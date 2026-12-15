import {builds} from "../ownedRuntime.testSupport";
import {describe,expect,it} from "vitest";
import {createAiLaunchSession} from "./launchSession";
import {vehicleRegistry} from "../../domain/vehicles/catalog";
import {treeSchedules,type TreeMode} from "../../domain/burnout/tree";
import {launchPlan} from "../../domain/ai/launch";
const config=(id="kairo-d300-ec-2026")=>vehicleRegistry.stockConfiguration(id);
function run(id:string|ReturnType<typeof config>,mode:TreeMode,options:Parameters<typeof createAiLaunchSession>[5]={}){
  const session=createAiLaunchSession(typeof id==="string"?config(id):id,"professional","quarter",42,mode,options);
  let state=session.initial,previous=state;
  const phases=new Set<string>([state.phase]);
  for(let i=0;i<2700&&state.phase!=="launched"&&state.phase!=="invalid";i++){
    previous=state;state=session.step(state);phases.add(state.phase);
    expect(state.participant.driver.tick).toBe(previous.participant.driver.tick+1);
    if(previous.phase==="burnout"&&state.phase==="staging")expect(state.staging.originM).toBe(state.participant.vehicle.distanceM);
  }
  return {session,state,phases};
}
describe("AI03 physical launch strategy",()=>{
  it.each(builds)("stages and launches %s with real pedals",id=>{
    const {session,state,phases}=run(id,"pro",{burnout:"skip"});
    expect(state.phase).toBe("launched");
    expect(phases).toEqual(new Set(["staging","ready","awaitingLaunch","launched"]));
    if(state.handoff.phase!=="active")throw Error("No handoff");
    expect(state.handoff.start.reactionMs).toBeGreaterThanOrEqual(session.plan.reactionDelayTicks*1000/60-1e-6);
    expect(state.handoff.start.vehicle).toBe(state.participant.vehicle);
    expect(state.handoff.start.powertrain).toBe(state.participant.powertrain);
    expect(state.handoff.start.snapshotTick).toBe(state.participant.driver.tick);
    expect(state.staging.phase).toBe("handedOff");
    expect(session.step(state)).toBe(state);
  });
  it("performs a physical RWD burnout and preserves tire wear through staging and launch",()=>{
    const {state,phases}=run("kairo-d300-ec-2026","sportsman",{burnout:"perform"});
    expect(state.phase).toBe("launched");expect(phases.has("burnout")).toBe(true);
    expect(state.burnout.phase).toBe("completed");
    expect(state.participant.vehicle.rear.wear).toBeGreaterThan(0);
    expect(state.participant.vehicle.rear.temperatureC).toBeGreaterThan(20);
  });
  it("can red-light on an explicit early-release plan; no artificial result or valid handoff",()=>{
    const {state}=run("kairo-d300-ec-2026","sportsman",{burnout:"skip",reactionDelayTicks:-treeSchedules.sportsman.greenTick});
    expect(state.phase).toBe("invalid");
    expect(state.tree.phase).toBe("red");
    expect(state.tree.reactionMs).toBeLessThan(0);
    expect(state.handoff).toMatchObject({phase:"invalid",reason:"falseStart"});
  });
  it("replays a launch with the same seed and plans safe default response delays",()=>{
    const a=run("kairo-d300-ec-2026","pro",{burnout:"skip"}),b=run("kairo-d300-ec-2026","pro",{burnout:"skip"});
    expect(a.state).toEqual(b.state);
    expect(a.session.plan.reactionDelayTicks).toBeGreaterThanOrEqual(6);
    expect(a.session.plan.reactionDelayTicks).toBeLessThanOrEqual(15);
    const engine=vehicleRegistry.resolveConfiguration(config("kairo-d300-ec-2026")).engine;
    expect(launchPlan(engine,0).targetRpm).toBeLessThanOrEqual(engine.redlineRpm);
    expect(()=>launchPlan(engine,0,{reactionDelayTicks:1.5})).toThrow(RangeError);
  });
  it("skips automatic burnout for AWD or already warm tires",()=>{
    expect(createAiLaunchSession(builds[1],"professional","quarter",1,"pro").initial.burnout.phase).toBe("skipped");
    expect(createAiLaunchSession(config(),"desert","quarter",1,"pro").initial.burnout.phase).toBe("skipped");
  });
});

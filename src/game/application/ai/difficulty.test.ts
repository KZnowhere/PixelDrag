import {describe,expect,it} from "vitest";
import {difficulties,resolveDifficulty,difficultyPlan,difficultyConstraints,type DifficultyLevel} from "../../domain/ai/difficulty";
import {createDifficultyOpponent} from "./difficultyOpponent";
import {createAiLaunchSession} from "./launchSession";
import {createAiParticipant} from "./participant";
import {createShiftStrategy} from "../../domain/ai/shifting";
import {vehicleRegistry} from "../../domain/vehicles/catalog";
import {raceDistances} from "../../domain/racing/distances";
const configuration=vehicleRegistry.stockConfiguration("kairo-d300-ec-2026");
const car=vehicleRegistry.resolveConfiguration(configuration);
const request={raceId:"difficulty-test",slot:0,seed:42,constraints:{vehicleIds:["kairo-d300-ec-2026"]}};
describe("AI05 seven difficulty levels",()=>{
  it("matches the seven canonical labels and ordered skill knobs",()=>{
    expect(difficulties.map(p=>p.name)).toEqual(["Rookie","Easy","Normal","Hard","Expert","Pro","Legendary"]);
    expect(difficulties.map(p=>p.rewardMultiplier)).toEqual([1,2,4,10,20,40,100]);
    for(let i=1;i<7;i++){
      const a=difficulties[i-1],b=difficulties[i];
      expect(b.reactionMaxTicks).toBeLessThan(a.reactionMaxTicks);
      expect(b.shiftErrorFraction).toBeLessThan(a.shiftErrorFraction);
      expect(b.mistakeProbability).toBeLessThan(a.mistakeProbability);
      expect(b.throttle).toBeGreaterThan(a.throttle);
      expect(b.tuningQuality).toBeGreaterThan(a.tuningQuality);
    }
    expect(Object.isFrozen(difficulties)).toBe(true);
  });
  it.each(difficulties.map(p=>p.level))("reproducible level %s uses actual launch and reaches the quarter-mile beam",level=>{
    const a=createDifficultyOpponent(request,level,"professional","quarter","pro",undefined,configuration.vehicleId);
    expect(a.plan).toEqual(difficultyPlan(level,a.definition.driverSeed,car.engine.redlineRpm));
    expect(a.plan.launch.reactionDelayTicks).toBeGreaterThanOrEqual(a.plan.profile.reactionMinTicks);
    expect(a.plan.launch.reactionDelayTicks).toBeLessThanOrEqual(a.plan.profile.reactionMaxTicks);
    // Same stock car/track across every level; only the policy changes.
    const launch=createAiLaunchSession(configuration,"professional","quarter",a.definition.driverSeed,"pro",{...a.plan.launch,burnout:"skip"});
    let s=launch.initial;
    for(let i=0;i<2700&&s.phase!=="launched"&&s.phase!=="invalid";i++)s=launch.step(s);
    expect(s.phase).toBe("launched");
    if(s.handoff.phase!=="active")throw Error("No handoff");
    const start=s.handoff.start;
    let state=s.participant;
    for(let i=0;i<10800&&state.vehicle.distanceM-start.startBeamM<raceDistances.quarter;i++)
      state=a.participant.step(state,a.shift.policy,{phase:"racing",treePhase:"launched"});
    expect(state.vehicle.distanceM-start.startBeamM).toBeGreaterThanOrEqual(raceDistances.quarter);
    expect(start.reactionMs).toBeGreaterThanOrEqual(a.plan.launch.reactionDelayTicks!*1000/60-1e-6);
    expect(state.powertrain.engine.condition).toBe(1);
  });
  it("uses seeded hesitation and slip throttle without mutating physics or shifting",()=>{
    const p=difficultyPlan(1,42,car.engine.redlineRpm);
    const ai=createAiParticipant(configuration,"professional","quarter",42);
    const policy=createShiftStrategy(configuration,p.shift).policy;
    const o={...ai.observe(ai.initial),phase:"racing" as const,gear:1,frontSlip:1};
    const clean=policy(o,.99),mistake=policy(o,0);
    expect(clean.throttle).toBeCloseTo(p.profile.throttle*p.profile.slipThrottle);
    expect(mistake.throttle).toBeCloseTo(clean.throttle*.25);
    expect(mistake.shifts).toEqual([]);
  });
  it("intersects vehicle constraints and preserves stricter conversion caps",()=>{
    expect(difficultyConstraints(2,{vehicleIds:["kairo-d300-ec-2026"],maxConversionCost:500})).toMatchObject({vehicleIds:["kairo-d300-ec-2026","rail-special"],maxConversionCost:500});
    expect(()=>difficultyConstraints(1,{maxConversionCost:-1})).toThrow(RangeError);
    expect(()=>difficultyConstraints(1,{vehicleIds:["unknown"]})).toThrow(RangeError);
    expect(()=>difficultyConstraints(1,{vehicleIds:["rail-special"]})).toThrow(RangeError);
    expect(()=>resolveDifficulty(8 as DifficultyLevel)).toThrow(RangeError);
    expect(()=>createDifficultyOpponent({...request,constraints:{vehicleIds:[]}},1,"professional","quarter","pro")).toThrow(/No eligible/);
  });
});

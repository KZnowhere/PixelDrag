import {describe,expect,it} from "vitest";
import {createShiftStrategy,calculateShiftPoints} from "../../domain/ai/shifting";
import {vehicleRegistry} from "../../domain/vehicles/catalog";
import {ratioInGear} from "../../domain/powertrain/transmission";
import {radiansPerSecondPerRpm} from "../../domain/powertrain/engine";
import {createAiParticipant} from "./participant";
import {createAiLaunchSession} from "./launchSession";
import {raceDistances} from "../../domain/racing/distances";
const config=(id="prototype-rwd")=>vehicleRegistry.stockConfiguration(id);
const racing={phase:"racing",treePhase:"launched"} as const;

describe("AI04 gear shift strategy",()=>{
  it.each(vehicleRegistry.listVehicles().map(v=>v.id))("plans valid adjacent-gear targets for %s",id=>{
    const car=vehicleRegistry.resolveConfiguration(config(id)),points=calculateShiftPoints(car.engine,car.transmission);
    expect(points.length).toBe(car.transmission.forwardRatios.length-1);
    for(const p of points){
      expect(p.targetRpm).toBeGreaterThan(car.engine.idleRpm);
      expect(p.targetRpm).toBeLessThanOrEqual(car.engine.redlineRpm);
      expect(p.projectedNextRpm).toBeCloseTo(p.targetRpm*ratioInGear(car.transmission,p.gear+1)/ratioInGear(car.transmission,p.gear));
      expect(p.projectedNextRpm).toBeLessThan(p.targetRpm);
      expect(Object.isFrozen(p)).toBe(true);
    }
    expect(Object.isFrozen(points)).toBe(true);
  });
  it("requests one clutch-safe shift at the planned threshold and waits for the real gearbox",()=>{
    const c=config(),car=vehicleRegistry.resolveConfiguration(c),ai=createAiParticipant(c,"professional","quarter",0);
    const {points,policy}=createShiftStrategy(c);
    const rpm=points[0].targetRpm,omega=rpm*radiansPerSecondPerRpm/ratioInGear(car.transmission,1);
    const observation={...ai.observe(ai.initial,racing),gear:1,rpm,drivenWheelOmega:omega,speedMps:20};
    expect(policy({...observation,rpm:rpm-1},0).shifts).toEqual([]);
    expect(policy(observation,0)).toEqual({throttle:0,brake:0,clutch:1,shifts:["shiftUp"]});
    expect(policy({...observation,shiftRemainingS:.1},0)).toEqual({throttle:0,brake:0,clutch:1,shifts:[]});
    expect(policy({...observation,gear:car.transmission.forwardRatios.length},0).shifts).toEqual([]);
    expect(policy({...observation,drivenWheelOmega:0},0).shifts).toEqual([]);
    expect(policy({...observation,drivenWheelOmega:omega*10},0).shifts).toEqual([]);
    expect(policy({...observation,phase:"awaitingLaunch"},0).shifts).toEqual([]);
    expect(policy({...observation,gear:-1},0).brake).toBe(1);
  });
  it("accepts bounded earlier/later targets without changing powertrain or gear ratios",()=>{
    const c=config(),base=createShiftStrategy(c),early=createShiftStrategy(c,{targetOffsetRpm:-300});
    expect(early.points[0].targetRpm).toBeLessThan(base.points[0].targetRpm);
    expect(()=>createShiftStrategy(c,{targetOffsetRpm:NaN})).toThrow(RangeError);
    expect(()=>createShiftStrategy(c,{targetOffsetRpm:9000})).toThrow(RangeError);
  });
  it.each(["prototype-rwd","vector-saloon","flare-gt","arc-sport","rail-special"])("uses real shift duration for %s gearbox kind",id=>{
    const c=config(id),car=vehicleRegistry.resolveConfiguration(c),ai=createAiParticipant(c,"professional","quarter",0);
    const {policy}=createShiftStrategy(c);
    let s=ai.initial,shiftStarted=false,completed=false;
    for(let i=0;i<3600;i++){
      const next=ai.step(s,policy);
      if(s.powertrain.gearbox.gear===1&&next.powertrain.gearbox.gear===2){
        shiftStarted=true;
        expect(next.lastInput).toMatchObject({clutch:1,throttle:0,shifts:["shiftUp"]});
        expect(next.powertrain.gearbox.shiftRemainingS).toBeGreaterThan(0);
        expect(next.powertrain.gearbox.shiftRemainingS).toBeLessThanOrEqual(car.transmission.shiftTimeS);
      }
      if(shiftStarted&&s.powertrain.gearbox.shiftRemainingS>0){
        expect(next.lastInput?.shifts).toEqual([]);
        if(next.powertrain.gearbox.shiftRemainingS===0){completed=true;break;}
      }
      s=next;
    }
    expect(shiftStarted).toBe(true);expect(completed).toBe(true);
  });
  it.each(["prototype-fwd","prototype-rwd","prototype-awd-diesel"])("continues the actual AI03 launch to a quarter-mile beam with %s",id=>{
    const c=config(id),launch=createAiLaunchSession(c,"professional","quarter",42,"pro",{burnout:"skip"});
    let staged=launch.initial;
    for(let i=0;i<2500&&staged.phase!=="launched"&&staged.phase!=="invalid";i++)staged=launch.step(staged);
    expect(staged.phase).toBe("launched");
    if(staged.handoff.phase!=="active")throw Error("No valid launch");
    const start=staged.handoff.start,ai=createAiParticipant(c,"professional","quarter",42),strategy=createShiftStrategy(c);
    let state=staged.participant,changes=0;
    expect(state.vehicle).toBe(start.vehicle);
    for(let i=0;i<10800&&state.vehicle.distanceM-start.startBeamM<raceDistances.quarter;i++){
      const next=ai.step(state,strategy.policy,racing);
      if(next.powertrain.gearbox.gear!==state.powertrain.gearbox.gear){
        expect(next.powertrain.gearbox.gear).toBe(state.powertrain.gearbox.gear+1);
        expect(next.powertrain.gearbox.missed).toBe(false);changes++;
      }
      state=next;
    }
    expect(state.vehicle.distanceM-start.startBeamM).toBeGreaterThanOrEqual(raceDistances.quarter);
    expect(changes).toBeGreaterThan(0);
    expect(state.driver.tick).toBeGreaterThan(start.snapshotTick);
  });
});

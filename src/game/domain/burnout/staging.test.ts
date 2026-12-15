import { describe,expect,it } from "vitest";
import { vehicleRegistry } from "../vehicles/catalog";
import { parkedPowertrain } from "../powertrain/assembly";
import { parkedVehicle,stepVehicle,stockPhysics } from "../physics/vehicle";
import { dryStrip } from "../physics/resistance";
import { idleBurnout,transitionBurnout } from "./session";
import { idleStaging,beginStaging,stepStaging,armStaging,releasePractice,configureLaunch,stagingDriverInput,STAGING_LIMIT_TICKS,PRACTICE_LIMIT_TICKS,launchRpmRange } from "./staging";
const car=vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration("kairo-d300-ec-2026"));
const burn=transitionBurnout(transitionBurnout(idleBurnout,"prepare"),"skip");
const start=()=>beginStaging(burn,idleStaging,5,car.engine);
const power={...parkedPowertrain(car),gearbox:{gear:1,shiftRemainingS:0,missed:false}};
const at=(distanceM:number)=>({...parkedVehicle(20),distanceM});
const input={throttle:1,brake:0,clutch:1,shifts:[] as const,automatic:false};
describe("B06 staging and launch",()=>{
  it("requires completed or skipped burnout and anchors to actual current position",()=>{
    expect(beginStaging(idleBurnout,idleStaging,5,car.engine)).toBe(idleStaging);
    expect(start()).toMatchObject({phase:"approach",originM:5});
    expect(stepStaging(start(),at(5.4),power).phase).toBe("pre-stage");
    expect(stepStaging(start(),at(5.7),power).phase).toBe("staged");
    expect(stepStaging(start(),at(6),power)).toMatchObject({phase:"cancelled",reason:"overshoot"});
  });
  it("only arms stationary first gear within zone and releases explicitly",()=>{
    const stage=stepStaging(start(),at(5.7),power);
    expect(armStaging(stage,{...at(5.7),speedMps:1},power)).toBe(stage);
    expect(armStaging(stage,at(5.7),parkedPowertrain(car))).toBe(stage);
    const ready=armStaging(stage,at(5.7),power);
    expect(ready.phase).toBe("ready");
    expect(releasePractice(stage,at(5.7),power)).toBe(stage);
    expect(releasePractice(ready,at(5.7),power).phase).toBe("launched");
    expect(stepStaging(ready,at(5.2),power)).toMatchObject({phase:"cancelled",reason:"leftStage"});
  });
  it("validates launch targets against engine bounds",()=>{
    const stage=start();
    expect(()=>configureLaunch(stage,car.engine,true,car.engine.limiterRpm+1)).toThrow(RangeError);
    expect(()=>configureLaunch(stage,car.engine,true,NaN)).toThrow(RangeError);
    expect(configureLaunch(stage,car.engine,true,launchRpmRange(car.engine).min).limiterEnabled).toBe(true);
  });
  it("uses actual ECU combustion cutoff in ready, not outside ready",()=>{
    const target=3000;
    const stage=configureLaunch(start(),car.engine,true,target);
    const ready=armStaging(stepStaging(stage,at(5.7),power),at(5.7),power);
    expect(stagingDriverInput(stage,car.engine,input)).toBe(input);
    const limited=stagingDriverInput(ready,car.engine,input);
    expect(limited.engineControls?.ecu?.revLimitRpm).toBe(target);
    let a={vehicle:at(5.7),powertrain:power},b=a;
    for(let i=0;i<240;i++){
      a=stepVehicle(stockPhysics(car),a.vehicle,a.powertrain,limited,dryStrip,1/60);
      b=stepVehicle(stockPhysics(car),b.vehicle,b.powertrain,input,dryStrip,1/60);
    }
    expect(a.powertrain.engine.rpm).toBeLessThan(target+300);
    expect(b.powertrain.engine.rpm).toBeGreaterThan(a.powertrain.engine.rpm+500);
    expect(stagingDriverInput(releasePractice(ready,at(5.7),power),car.engine,input)).toBe(input);
  });
  it("times out staging and bounds practice launch without race results",()=>{
    expect(stepStaging({...start(),elapsedTicks:STAGING_LIMIT_TICKS-1},at(5),power)).toMatchObject({phase:"cancelled",reason:"timeout"});
    const ready=armStaging(stepStaging(start(),at(5.7),power),at(5.7),power);
    const launch=releasePractice(ready,at(5.7),power);
    expect(stepStaging({...launch,launchTicks:PRACTICE_LIMIT_TICKS-1},at(9),power)).toMatchObject({phase:"completed",reason:"practiceLimit",launchTicks:PRACTICE_LIMIT_TICKS});
  });
});

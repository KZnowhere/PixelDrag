import {describe,expect,it} from "vitest";
import {planRunoffLength,extendRunoffLength,runoffPedals,runoffAtRest,RUNOFF_COAST_TICKS,RUNOFF_BRAKE_RAMP_TICKS} from "./runoff";
import {advanceBrakingMotion,advanceMotion} from "../physics/longitudinal";

describe("FL03 shutdown policy",()=>{
  it("allocates more virtual road for faster cars, weaker brakes and lower grip",()=>{
    const baseline=planRunoffLength(40,10,1);
    expect(planRunoffLength(90,10,1)).toBeGreaterThan(baseline);
    expect(planRunoffLength(40,2,1)).toBeGreaterThan(baseline);
    expect(planRunoffLength(40,10,.3)).toBeGreaterThan(baseline);
    expect(extendRunoffLength(baseline,baseline+1,100)).toBeGreaterThan(baseline);
  });
  it("coasts first, progressively applies brakes and disconnects the clutch",()=>{
    expect(runoffPedals(0,70,10)).toMatchObject({throttle:0,brake:0,clutch:0,automatic:false,stopAtRest:false});
    const first=runoffPedals(RUNOFF_COAST_TICKS,70,10);
    const full=runoffPedals(RUNOFF_COAST_TICKS+RUNOFF_BRAKE_RAMP_TICKS,70,10);
    expect(first.brake).toBeGreaterThan(0);expect(first.brake).toBeLessThan(full.brake);
    expect(full).toMatchObject({throttle:0,clutch:1,stopAtRest:true,shifts:[]});
    expect(runoffPedals(500,.2,10).brake).toBeGreaterThanOrEqual(.35);
  });
  it("checks wheel motion as well as chassis speed",()=>{
    expect(runoffAtRest(.05,.1,.2)).toBe(true);
    expect(runoffAtRest(.05,2,.2)).toBe(false);
    expect(runoffAtRest(2,0,0)).toBe(false);
  });
  it("integrates a zero-speed crossing instead of reversing or snapping to a track boundary",()=>{
    const before={distanceM:500,speedMps:.2,accelerationMps2:0};
    const next=advanceBrakingMotion(before,-10000,1000,.05);
    expect(next.speedMps).toBe(0);expect(next.distanceM).toBeCloseTo(500.002);
    expect(advanceBrakingMotion(next,-10000,1000,.05).distanceM).toBe(next.distanceM);
    expect(advanceMotion(before,-10000,1000,.05).speedMps).toBeLessThan(0);
  });
});

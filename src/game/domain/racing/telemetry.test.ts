import {describe,expect,it} from "vitest";
import {beginTelemetry,advanceTelemetry,closeTelemetry,MAX_RACE_SAMPLES,MAX_SHIFT_EVENTS} from "./telemetry";
import type {RaceStart} from "../burnout/raceHandoff";
import {idleBurnout,transitionBurnout} from "../burnout/session";
import {parkedVehicle} from "../physics/vehicle";
import {parkedPowertrain} from "../powertrain/assembly";
import {vehicleRegistry} from "../vehicles/catalog";
import {dryStrip} from "../physics/resistance";
const configuration=vehicleRegistry.stockConfiguration("kairo-d300-ec-2026");
const v={...parkedVehicle(20),distanceM:5.5},p=parkedPowertrain(vehicleRegistry.resolveConfiguration(configuration));
const start:RaceStart={configuration,road:dryStrip,burnout:transitionBurnout(transitionBurnout(idleBurnout,"prepare"),"skip"),
  treeMode:"pro",reactionMs:200,greenElapsedMs:1000,departureElapsedMs:1200,snapshotTick:73,snapshotElapsedMs:73*1000/60,
  startBeamM:5,distanceAfterBeamM:.5,vehicle:v,powertrain:p};
const pedals={throttle:1,brake:0,clutch:0,shifts:[]} as const;
const begin=()=>beginTelemetry(start,pedals,0);
describe("R07 race telemetry",()=>{
  it("starts at the real first post-launch snapshot and preserves input commands separately",()=>{
    const t=begin();
    expect(t.samples).toEqual([expect.objectContaining({tick:73,distanceM:.5,throttle:1,engineThrottle:0})]);
    expect(t.last.etMs).toBeCloseTo(start.snapshotElapsedMs-start.departureElapsedMs);
    expect(t.samples[0].rpm).toBe(p.engine.rpm);
    expect(t.start).toBe(start);expect(Object.isFrozen(t.samples)).toBe(true);
  });
  it("samples every sixth tick, ignores duplicates and closes with an off-cadence sample",()=>{
    const initial=begin();let t=initial;
    for(let i=1;i<=7;i++)t=advanceTelemetry(t,73+i,(73+i)*1000/60,v,p,pedals,(73+i)*1000/60-1200,false);
    expect(t.samples.map(s=>s.tick)).toEqual([73,79]);expect(initial.samples).toHaveLength(1);
    expect(advanceTelemetry(t,80,1400,v,p,pedals,200,false)).toBe(t);
    const end=closeTelemetry(t);
    expect(end.samples.map(s=>s.tick)).toEqual([73,79,80]);
    expect(closeTelemetry(end)).toBe(end);
    expect(advanceTelemetry(end,81,1400,v,p,pedals,200,false)).toBe(end);
  });
  it("interpolates first speed thresholds and clips peak and threshold timing at finish",()=>{
    const t=advanceTelemetry(begin(),74,1300,{...v,speedMps:40,accelerationMps2:6},p,pedals,100,false);
    expect(t.hundredMs).toBeCloseTo(start.snapshotElapsedMs-1200+(100-(start.snapshotElapsedMs-1200))*(100/3.6)/40);
    const end=advanceTelemetry(t,75,1400,{...v,speedMps:80,accelerationMps2:10},p,pedals,125,true);
    expect(end.twoHundredMs).toBeNull();expect(end.peakSpeedMps).toBeCloseTo(50);expect(end.peakAccelerationMps2).toBeCloseTo(7);
    expect(end.last.etMs).toBe(200);expect(end.last.speedMps).toBe(80);expect(end.closed).toBe(true);
    expect(end.hundredMs).toBe(t.hundredMs);
  });
  it("detects forward driven-axle slip only and does not count past the cutoff",()=>{
    const a=advanceTelemetry(begin(),74,1300,{...v,speedMps:5,front:{...v.front,slip:.8},rear:{...v.rear,slip:-.5}},p,pedals,100,false);
    expect(a.wheelspinMs).toBe(0);
    const b=advanceTelemetry(a,75,1400,{...v,speedMps:5,rear:{...v.rear,slip:.3}},p,pedals,125,true);
    expect(b.wheelspinMs).toBe(25);
  });
  it("records observed gear changes, not repeated holds or a change observed after cutoff",()=>{
    const shifted={...p,gearbox:{...p.gearbox,gear:1}};
    const a=advanceTelemetry(begin(),74,1300,v,shifted,pedals,100,false);
    expect(a.shifts).toEqual([{etMs:100,from:0,to:1,rpm:p.engine.rpm}]);
    const b=advanceTelemetry(a,75,1400,v,shifted,pedals,200,false);
    const end=advanceTelemetry(b,76,1500,v,p,pedals,250,true);
    expect(end.shifts).toBe(a.shifts);
  });
  it("bounds sample and shift storage across a long run, retains first and final tick",()=>{
    let t=begin();
    for(let i=1;i<=10805;i++){
      const tick=start.snapshotTick+i,elapsed=tick*1000/60;
      t=advanceTelemetry(t,tick,elapsed,v,{...p,gearbox:{...p.gearbox,gear:i%2}},pedals,elapsed-1200,i===10805);
    }
    expect(t.samples.length).toBeLessThanOrEqual(MAX_RACE_SAMPLES);
    expect(t.samples[0].tick).toBe(start.snapshotTick);expect(t.samples.at(-1)).toBe(t.last);
    expect(t.shifts.length).toBe(MAX_SHIFT_EVENTS);expect(t.omittedShifts).toBe(10805-MAX_SHIFT_EVENTS);
  });
});

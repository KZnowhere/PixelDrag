import { describe, expect, it } from "vitest";
import { stockDrive } from "../powertrain/drivetrain";
import { parkedPowertrain } from "../powertrain/assembly";
import { vehicleRegistry } from "../vehicles/catalog";
import { parkedVehicle, stepVehicle, stockPhysics } from "../physics/vehicle";
import { axleBrakes, roadSuspension } from "../physics/suspension";
import { dryStrip } from "../physics/resistance";
import { burnoutBrakeAxles, burnoutDriverInput } from "./drivePolicy";

const base = vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration("kairo-d300-ec-2026"));
const cases = [["FWD","rear"],["RWD","front"],["AWD","both"]] as const;
const input = Object.freeze({ throttle: 1, brake: 1, clutch: 0, shifts: [] as const, automatic: false });

describe("B02–B04 preparation brake routing", () => {
  it.each(cases)("routes %s pedal to %s without changing powertrain controls", (layout, axle) => {
    const drive = stockDrive(base.chassis, layout);
    expect(burnoutBrakeAxles(drive)).toBe(axle);
    expect(burnoutDriverInput(drive,input)).toEqual({...input,brakeAxles:axle});
    expect(burnoutDriverInput(drive,{...input,brake:0}).brake).toBe(0);
  });
  it.each(cases)("preserves %s rated brake capacity and releases all brake torque at zero pedal", (layout, axle) => {
    const normal = axleBrakes(roadSuspension,.5);
    const routed = axleBrakes(roadSuspension,.5,burnoutBrakeAxles(stockDrive(base.chassis,layout)));
    expect(routed).toEqual({ frontNm: axle==="rear" ? 0 : normal.frontNm, rearNm: axle==="front" ? 0 : normal.rearNm });
    expect(axleBrakes(roadSuspension,0,axle)).toEqual({frontNm:0,rearNm:0});
  });
  it("rejects invalid AWD torque split rather than silently converting it to RWD", () => {
    expect(()=>burnoutBrakeAxles({...stockDrive(base.chassis,"AWD"),frontFraction:0})).toThrow(RangeError);
  });

  it.each(cases)("simulates %s on identical chassis with actual axle torque and contact heating", (layout) => {
    const drive = {...stockDrive(base.chassis,layout), efficiency:.92,inertiaKgM2:1.2};
    const car = {...base, drive};
    const setup = stockPhysics(car);
    const initial = parkedPowertrain(car);
    let state = {vehicle:parkedVehicle(20),powertrain:{...initial,engine:{...initial.engine,rpm:4000},gearbox:{gear:1,shiftRemainingS:0,missed:false}}};
    const road = {...dryStrip,grip:.35};
    let frontPeak=0,rearPeak=0,frontSlip=0,rearSlip=0;
    for(let i=0;i<180;i++){
      state=stepVehicle(setup,state.vehicle,state.powertrain,burnoutDriverInput(drive,input),road,1/60);
      frontPeak=Math.max(frontPeak,state.powertrain.frontNm);rearPeak=Math.max(rearPeak,state.powertrain.rearNm);
      frontSlip=Math.max(frontSlip,Math.abs(state.vehicle.front.slip));rearSlip=Math.max(rearSlip,Math.abs(state.vehicle.rear.slip));
      expect(Number.isFinite(state.vehicle.speedMps)).toBe(true);
    }
    if(layout==="FWD"){expect(frontPeak).toBeGreaterThan(0);expect(rearPeak).toBe(0);expect(frontSlip).toBeGreaterThan(.1);expect(state.vehicle.front.temperatureC).toBeGreaterThan(20);}
    else if(layout==="RWD"){expect(rearPeak).toBeGreaterThan(0);expect(frontPeak).toBe(0);expect(rearSlip).toBeGreaterThan(.1);expect(state.vehicle.rear.temperatureC).toBeGreaterThan(20);}
    else {expect(frontPeak).toBeGreaterThan(0);expect(rearPeak).toBeGreaterThan(0);}
    for(const axle of [state.vehicle.front,state.vehicle.rear]){
      expect(Number.isFinite(axle.temperatureC)).toBe(true);expect(axle.temperatureC).toBeGreaterThanOrEqual(20);
      expect(axle.wear).toBeGreaterThanOrEqual(0);expect(axle.wear).toBeLessThanOrEqual(1);
    }
  });
  it.each(cases)("does not invent tire heat for unpowered %s at rest", (layout) => {
    const car={...base,drive:stockDrive(base.chassis,layout)};
    let state={vehicle:parkedVehicle(20),powertrain:parkedPowertrain(car)};
    for(let i=0;i<120;i++) state=stepVehicle(stockPhysics(car),state.vehicle,state.powertrain,burnoutDriverInput(car.drive,{...input,throttle:0}),dryStrip,1/60);
    expect(state.vehicle).toEqual(parkedVehicle(20));
  });
  it("AWD keeps actual torque split and never creates a fictitious rear-only mode", () => {
    const drive={...stockDrive(base.chassis,"AWD"),frontFraction:.3};
    const car={...base,drive};
    const initial=parkedPowertrain(car);
    const state=stepVehicle(stockPhysics(car),parkedVehicle(20),{...initial,engine:{...initial.engine,rpm:4000},gearbox:{gear:1,shiftRemainingS:0,missed:false}},burnoutDriverInput(drive,input),dryStrip,1/60);
    expect(state.powertrain.frontNm).toBeGreaterThan(0);
    expect(state.powertrain.rearNm).toBeGreaterThan(0);
    expect(state.powertrain.frontNm/(state.powertrain.frontNm+state.powertrain.rearNm)).toBeCloseTo(.3);
  });
});

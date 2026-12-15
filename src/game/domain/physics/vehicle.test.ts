import { expect, it } from "vitest";
import { parkedPowertrain } from "../powertrain/assembly";
import { stockDrive } from "../powertrain/drivetrain";
import { vehicleRegistry } from "../vehicles/catalog";
import { dryStrip } from "./resistance";
import { parkedVehicle, stepVehicle, stockPhysics } from "./vehicle";
const base = vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration("kairo-d300-ec-2026"));
const pedals = { throttle: 1, brake: 0, clutch: 0, shifts: [], automatic: true };

it.each(["FWD", "RWD", "AWD"] as const)("accelerates and brakes a controlled %s chassis on two surfaces", layout => {
  const drive = stockDrive(base.chassis, layout);
  const setup = stockPhysics({ ...base, drive: { ...drive, efficiency: .92, inertiaKgM2: 1.2 } });
  const simulate = (grip: number) => {
    let state = { powertrain: parkedPowertrain(base), vehicle: parkedVehicle(20) };
    for (let i = 0; i < 360; i++) state = stepVehicle(setup, state.vehicle, state.powertrain, pedals, { ...dryStrip, grip }, 1/60);
    return state;
  };
  const dry = simulate(1), ice = simulate(.18);
  expect(dry.vehicle.distanceM).toBeGreaterThan(ice.vehicle.distanceM);
  expect(dry.vehicle.speedMps).toBeGreaterThan(10);
  expect(dry.vehicle.speedMps).toBeLessThan(70);
  let stop = dry;
  for (let i = 0; i < 360; i++) stop = stepVehicle(setup, stop.vehicle, stop.powertrain, { ...pedals, throttle: 0, brake: 1, clutch: 1 }, dryStrip, 1/60);
  expect(Math.abs(stop.vehicle.speedMps)).toBeLessThan(.2);
});
it("keeps a neutral, unpowered vehicle stationary and both tires at ambient", () => {
  const setup = stockPhysics(base);
  let state = { powertrain: parkedPowertrain(base), vehicle: parkedVehicle(20) };
  for (let i=0; i<300; i++) state = stepVehicle(setup, state.vehicle, state.powertrain, { ...pedals, throttle: 0, automatic: false }, dryStrip, 1/60);
  expect(state.vehicle).toEqual(parkedVehicle(20));
});

it.each([.72, 1, 1.08])("uses actual vehicle braking to reach rest on grip %s", grip => {
  const setup = stockPhysics(base);
  let state = { powertrain: parkedPowertrain(base), vehicle: parkedVehicle(20) };
  for (let i = 0; i < 600; i++) state = stepVehicle(setup, state.vehicle, state.powertrain, pedals, { ...dryStrip, grip }, 1/60);
  const crossing = state.vehicle;
  expect(crossing.speedMps).toBeGreaterThan(10);
  let stopped = false;
  for (let i = 0; i < 7200; i++) {
    const previous = state.vehicle;
    const ramp = Math.min(1, Math.max(0, (i - 29) / 45));
    state = stepVehicle(setup, previous, state.powertrain,
      { throttle:0, brake:ramp*.65, clutch:i>=30?1:0, shifts:[], automatic:false, stopAtRest:i>=30 },
      { ...dryStrip, grip }, 1/60);
    expect(state.vehicle.distanceM).toBeGreaterThanOrEqual(previous.distanceM);
    expect(state.vehicle.speedMps).toBeGreaterThanOrEqual(0);
    if (Math.abs(state.vehicle.speedMps)<=.1 && Math.abs(state.vehicle.front.omega)<=.5 && Math.abs(state.vehicle.rear.omega)<=.5) {
      stopped=true;break;
    }
  }
  expect(stopped).toBe(true);
  expect(state.vehicle.distanceM).toBeGreaterThan(crossing.distanceM);
});

import { expect, it } from "vitest";
import { parkedPowertrain } from "../powertrain/assembly";
import { stockDrive } from "../powertrain/drivetrain";
import { vehicleRegistry } from "../vehicles/catalog";
import { dryStrip } from "./resistance";
import { parkedVehicle, stepVehicle, stockPhysics } from "./vehicle";
const base = vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration("prototype-rwd"));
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

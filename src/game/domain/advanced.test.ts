import { it, expect } from "vitest";
import { calibrate, parseTune } from "./tuning";
import { fitted } from "./workshop";
import { vehicleRegistry } from "./vehicles/catalog";
import { parkedVehicle, stepVehicle } from "./physics/vehicle";
import { parkedPowertrain } from "./powertrain/assembly";
import { dryStrip } from "./physics/resistance";
const id = "kairo-d300-ec-2026",
  config = vehicleRegistry.stockConfiguration(id);
it("resolves gearing and height and validates spray availability", () => {
  const setup = calibrate(fitted(id), parseTune(config, { gear0: 4.2, height: -30, shift: 3800 }));
  expect(setup.powertrain.transmission.forwardRatios[0]).toBe(4.2);
  expect(setup.powertrain.chassis.centerOfGravityHeightM).toBeCloseTo(0.65);
  expect(() => parseTune(config, { spray: 3400 })).toThrow();
  expect(() => parseTune(config, { shift: 6000, rpm: 4000 })).toThrow();
  expect(() => parseTune(config, { gear0: 200 })).toThrow();
});
it("reduces manifold pressure by gear in the production integrator", () => {
  function pressure(gate0: number) {
    const s = calibrate(fitted(id), parseTune(config, { gate0 })),
      p = parkedPowertrain(s.powertrain);
    return stepVehicle(
      s,
      parkedVehicle(20),
      { ...p, engine: { ...p.engine, rpm: 5000, throttle: 1 }, gearbox: { ...p.gearbox, gear: 1 } },
      { engineControls: { ecu: s.ecu }, throttle: 1, automatic: false, brake: 0, clutch: 1, shifts: [] },
      dryStrip,
      1 / 60,
    ).powertrain.engine.boostPa;
  }
  expect(pressure(50)).toBeCloseTo(pressure(100) / 2);
});

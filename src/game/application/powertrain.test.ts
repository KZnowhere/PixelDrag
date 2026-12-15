import { builds, ownedGarage } from "./ownedRuntime.testSupport";
import { expect, it } from "vitest";
import { ownedRuntime as createGameRuntime } from "./ownedRuntime.testSupport";
import { STEP_MS } from "./clock";
import { vehicleRegistry } from "../domain/vehicles/catalog";
import { parkedPowertrain, stepPowertrain } from "../domain/powertrain/assembly";

it.each(vehicleRegistry.listVehicles())("integrates $id under load and in neutral", chassis => {
  const vehicle = vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(chassis.id));
  let state = parkedPowertrain(vehicle);
  const pedals = { throttle: 1, brake: 0, clutch: 0, shifts: [] };
  for (let i = 0; i < 100; i++) state = stepPowertrain(vehicle, state, pedals, 0, 0, 1/60, true);
  expect(state.gearbox.gear).toBe(1);
  expect(state.frontNm + state.rearNm).toBeGreaterThan(0);
  expect(state.engine.rpm).toBeGreaterThanOrEqual(vehicle.engine.idleRpm);
  if (chassis.drivetrain === "FWD") expect(state.rearNm).toBe(0);
  if (chassis.drivetrain === "RWD") expect(state.frontNm).toBe(0);
  const clutch = stepPowertrain(vehicle, state, { ...pedals, clutch: 1 }, 0, 0, 1/60);
  expect(clutch.frontNm + clutch.rearNm).toBe(0);
});
it("drives the runtime from sampled inputs and resets to the selected engine's idle", () => {
  const run = (hz: number) => {
    const game = createGameRuntime();
    game.updateGarage(ownedGarage(builds[1]));
    const before = game.getProgress();
    game.start();
    game.input.press("test", "throttle");
    for (let i = 0; i < hz; i++) game.advance(1000/hz);
    const snapshot = game.getSnapshot().powertrain;
    expect(snapshot.engine.rpm).toBeGreaterThan(750);
    game.reset();
    expect(game.getSnapshot().powertrain.engine.rpm).toBe(750);
    expect(game.getProgress()).toEqual(before);
    game.advance(STEP_MS);
    return snapshot;
  };
  expect(run(30)).toEqual(run(144));
});

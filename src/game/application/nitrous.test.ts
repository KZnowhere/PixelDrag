import { conversionPreview } from "../domain/workshop";
import { it, expect } from "vitest";
import { createGameRuntime } from "./runtime";
import { emptyProgression } from "../domain/progression";
import { parts, stock, toggle, acquire } from "../domain/store";
import { canReady } from "../domain/burnout/staging";
function run(armed: boolean, installed: boolean) {
  const r = createGameRuntime(),
    item = parts.find((p) => p.id === "n2o")!;
  const initial = stock(acquire(emptyProgression(), "one", "kairo-d300-ec-2026"), item, 1);
  const car = initial.vehicles[0];
  const configuration=conversionPreview(car,{engineId:"petrol-i6-turbo"}).configuration;
  const garage={...initial,vehicles:[{...car,configuration}]};
  r.createPlayer("123e4567-e89b-42d3-a456-426614174000", "Test");
  r.updateGarage(installed ? toggle(garage, garage.vehicles[0], item) : garage);
  r.setAssists({ stage: true, automatic: true });
  r.prepareBurnout();
  r.skipBurnout();
  r.beginStaging();
  for (let i = 0; i < 1600; i++) {
    const s = r.getSnapshot();
    if (canReady(s.staging, s.vehicle, s.powertrain)) break;
    r.advance(1000 / 60);
  }
  r.armStaging();
  r.startTree("pro", "race");
  for (let i = 0; i < 58; i++) r.advance(1000 / 60);
  r.input.keyDown("KeyW");
  if (armed) r.input.keyDown("ShiftLeft");
  for (let i = 0; i < 2000 && r.getSnapshot().status === "running"; i++) r.advance(1000 / 60);
  const s = r.getSnapshot();
  if (s.race.phase !== "finished") throw Error("no time slip");
  return { spent: s.nitrousTicks, et: s.race.finish.etMs };
}
it("uses at most four seconds of installed charge on a full throttle pass", () => {
  expect(run(true, false).spent).toBe(0);
  const led = run(true, true),
    baseline = run(false, true);
  expect(led.spent).toBe(240);
  expect(baseline.spent).toBe(0);
  expect(led.et).not.toBe(baseline.et);
});

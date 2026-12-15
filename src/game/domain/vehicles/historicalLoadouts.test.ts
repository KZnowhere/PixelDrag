import { expect, it } from "vitest";
import { cupById, qualifies } from "../cup";
import { acquire, appearance, parts, stock, quantity } from "../store";
import { emptyProgression, parseProgression } from "../progression";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { historicalLoadouts, materializeHistoricalLoadout } from "./historicalLoadouts.testSupport";
import { calibrate } from "../tuning";
import { fitted, conversionPreview } from "../workshop";
import { wattsPerHorsepower } from "../powertrain/engine";

const garage = acquire(emptyProgression(), "truck", kairoId);

it.each(historicalLoadouts)("preserves saved historical $name through individual parts and tune", recipe => {
  const plan = materializeHistoricalLoadout(garage, "truck", recipe);
  const reload = parseProgression(JSON.parse(JSON.stringify(plan.next)));
  const truck = reload.vehicles[0];
  expect(calibrate(fitted(kairoId, reload), truck.tune)).toEqual(plan.setup);
  expect(appearance(truck)).toEqual(appearance(plan.car));
  expect(truck.installed ?? []).toEqual(recipe.items);
  expect(reload.parts).toEqual(plan.next.parts);
  const ps = Math.max(...plan.dynoRun.curve.map(t => t.hp)) * wattsPerHorsepower / 735.49875;
  expect(qualifies(cupById("diesel"), kairoId, reload)).toBe(true);
  expect(qualifies(cupById("turbo"), kairoId, reload)).toBe(true);
  const [low, high] = [[189, 191], [250, 350], [400, 600], [700, 1100]][historicalLoadouts.indexOf(recipe)];
  expect(ps).toBeGreaterThanOrEqual(low);
  expect(ps).toBeLessThanOrEqual(high);
  expect(qualifies(cupById("stock"), kairoId, reload)).toBe(recipe.items.length === 0);
});

it("retains paid individual inventory and supports conversion on historical loadouts", () => {
  const ecu = parts.find(t => t.id === "ecu")!;
  const withSpare = stock(garage, ecu, 1);
  const street = materializeHistoricalLoadout(withSpare, "truck", historicalLoadouts[1]);
  expect(quantity(street.next, ecu)).toBe(1);
  const pro = materializeHistoricalLoadout(garage, "truck", historicalLoadouts[3]);
  expect(pro.setup.powertrain.transmission.id).toBe("kd4-drag");
  expect(pro.setup.frontTire.compound).toBe("sport");
  expect(pro.setup.rearTire.compound).toBe("slick");
  expect(conversionPreview({ ...pro.car, tune: { ...pro.car.tune, diff: 2 } }, { layout: "AWD" }).retainedTune).toEqual(pro.car.tune);
});

import { expect, it } from "vitest";
import { createCatalogAvailability } from "./availability";
import { cupById, qualifies } from "../cup";
import { acquire, stock, parts, quantity, appearance } from "../store";
import { emptyProgression, parseProgression } from "../progression";
import { kd6, kdDrag } from "../../content/components/kd";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { kairoBuilds, planKairoBuild } from "./kairoBuilds";
import { calibrate } from "../tuning";
import { fitted, conversionPreview } from "../workshop";
import { wattsPerHorsepower } from "../powertrain/engine";

const garage = acquire(emptyProgression(), "truck", kairoId, createCatalogAvailability([kairoId]));
it("prices only missing parts and labor, returns spares and preserves another car's reservations", () => {
  const ecu = parts.find(t => t.id === "ecu")!;
  const street = kairoBuilds[1];
  const plain = planKairoBuild(garage, "truck", street);
  const discounted = planKairoBuild(stock(garage, ecu, 1), "truck", street);
  expect(discounted.cost).toBe(plain.cost - ecu.price);
  const other = {...stock(garage, ecu, 1),vehicles:[...garage.vehicles,{id:"car",configuration:{vehicleId:"arc-sport",engineId:"petrol-i6-turbo",transmissionId:"manual-6-sport"}}]};
  const withReservation = { ...other, vehicles: [other.vehicles[0], { ...other.vehicles[1], installed: ["ecu"] }] };
  const built = planKairoBuild(withReservation, "truck", street);
  expect(built.cost).toBe(plain.cost);
  expect(quantity(built.next, ecu)).toBe(2);
  expect(planKairoBuild(built.next, "truck", street).cost).toBe(0);

  const pro = planKairoBuild(built.next, "truck", kairoBuilds[3]);
  expect(pro.setup.powertrain.transmission.id).toBe(kdDrag.id);
  expect(pro.setup.frontTire.compound).toBe("sport");
  expect(pro.setup.rearTire.compound).toBe("slick");
  const converted = conversionPreview({ ...pro.car, tune: { ...pro.car.tune, diff: 2 } }, { layout: "AWD" });
  expect(converted.retainedTune).toEqual(pro.car.tune);
  const restored = planKairoBuild(pro.next, "truck", kairoBuilds[0]);
  expect(restored.setup.powertrain.transmission.id).toBe(kd6.id);
  expect(qualifies(cupById("stock"), kairoId, pro.next)).toBe(false);
  expect(qualifies(cupById("stock"), kairoId, restored.next)).toBe(true);
  expect(planKairoBuild(restored.next, "truck", kairoBuilds[3]).cost).toBe(250);
  expect(restored.setup.powertrain.engine).toEqual(fitted(kairoId).powertrain.engine);
  expect(restored.next.parts).toEqual(pro.next.parts);
  expect(restored.next.vehicles[1]).toEqual(withReservation.vehicles[1]);
});

it.each(kairoBuilds)("restores $name using only saved components and tune", recipe => {
  const plan = planKairoBuild(garage, "truck", recipe);
  const reload = parseProgression(JSON.parse(JSON.stringify(plan.next)));
  const truck = reload.vehicles[0];
  expect(calibrate(fitted(kairoId, reload), truck.tune)).toEqual(plan.setup);
  expect(appearance(truck)).toEqual(appearance(plan.car));
  expect(planKairoBuild(reload, "truck", recipe).cost).toBe(0);
  const ps = Math.max(...plan.dynoRun.curve.map(t => t.hp)) * wattsPerHorsepower / 735.49875;
  console.log(recipe.name, plan.cost, plan.dynoRun.hp, Math.round(ps), plan.dynoRun.torque);
  expect(qualifies(cupById("diesel"), kairoId, reload)).toBe(true);
  expect(qualifies(cupById("turbo"), kairoId, reload)).toBe(true);
  const [low, high] = [[189, 191], [250, 350], [400, 600], [700, 1100]][kairoBuilds.indexOf(recipe)];
  expect(ps).toBeGreaterThanOrEqual(low);
  expect(ps).toBeLessThanOrEqual(high);
});

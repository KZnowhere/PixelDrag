import { expect, it } from "vitest";
import { createMatchHost } from "./match";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { difficulties } from "../../domain/ai/difficulty";
it.each(difficulties)("uses fixed stock hardware at $name with stable decisions", ({ level }) => {
  const fixedVehicle = "kairo-d300-ec-2026";
  const setup = () => createMatchHost({ fixedVehicle, seed: 888, difficulty: level }, "airport", "mile");
  const a = setup(),
    b = setup();
  expect(a.initial.definition.configuration).toMatchObject(vehicleRegistry.stockConfiguration(fixedVehicle));
  expect(a.prepare(a.initial, 1)).toEqual(b.prepare(b.initial, 1));
});
it("rejects an unknown fixed entry", () =>
  expect(() =>
    createMatchHost({ fixedVehicle: "unknown", difficulty: 2, seed: 1 }, "airport", "mile"),
  ).toThrow());

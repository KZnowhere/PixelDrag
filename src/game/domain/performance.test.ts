import { it, expect } from "vitest";
import { rating } from "./performance";
import { vehicleRegistry as catalog } from "./vehicles/catalog";
import { emptyProgression } from "./progression";
it("measures the current catalog over three physical beams", () => {
  const cars = catalog.listVehicles();
  expect(cars.length).toBe(12);
  expect(new Set(cars.map((c) => [c.massKg, c.dragCoefficient, c.stockEngineId].join("-"))).size).toBe(
    cars.length,
  );
  const scores = cars.map((v) => rating(v.id));
  for (const { time } of scores) {
    expect(time.quarter).toBeGreaterThan(0);
    expect(time.half).toBeGreaterThan(time.quarter);
    expect(time.mile).toBeGreaterThan(time.half);
  }
  expect(Object.fromEntries(cars.map((c, i) => [c.id, scores[i].grade]))).toEqual({
    "prototype-rwd": "A",
    "prototype-fwd": "C",
    "prototype-awd-diesel": "D",
    "vector-saloon": "D",
    "arc-sport": "S",
    "iron-eight": "B",
    "flare-gt": "R",
    "apex-r": "R",
    "mesa-pickup": "C",
    "foundry-68": "A",
    "rail-special": "X",
    "kairo-d300-ec-2026": "D",
  });
  expect(new Set(scores.map((s) => s.grade)).size).toBe(7);
}, 30000);
it("does not downclass a detuned engine and rejects nonfinite values", () => {
  const id = "prototype-rwd",
    configuration = catalog.stockConfiguration(id);
  const build = (cap: number) => ({
    ...emptyProgression(),
    vehicles: [{ id: "car", configuration, tune: { cap } }],
  });
  expect(rating(id, build(100)).points).toBeGreaterThanOrEqual(rating(id).points);
  expect(rating(id, build(100)).time.quarter).toBeGreaterThan(rating(id).time.quarter);
  expect(() => rating(id, build(NaN))).toThrow();
});

import { expect, it } from "vitest";
import { enterCup } from "./bracket";
import { emptyProgression, parseProgression } from "../domain/progression";
import { advanceCup, qualifies, cups } from "../domain/cup";
import { acquire } from "../domain/store";
import { vehicleRegistry } from "../domain/vehicles/catalog";
it.each(cups)("has a legal field in $name", (c) => {
  const id = vehicleRegistry.listVehicles()[0].id;
  if(["FWD","AWD","na","pro"].includes(c.id)){
    expect(qualifies(c,id)).toBe(false);
    expect(()=>enterCup(acquire(emptyProgression(),"car",id),c,"race1",42)).toThrow("Ineligible");
    return;
  }
  expect(qualifies(c,id)).toBe(true);
  const p = acquire(emptyProgression(), "car", id);
  const b = parseProgression(enterCup(p, c, "race1", 42));
  expect(b.bracket?.field.length).toBe(7);
  expect(() => parseProgression({ ...b, vehicles: [{ ...b.vehicles[0], tune: { rear: 180 } }] })).toThrow();
  expect(() => enterCup(b, c, "again", 22)).toThrow();
  const semi = advanceCup(b, true),
    final = advanceCup(semi, true);
  expect(semi.bracket?.round).toBe(1);
  expect(advanceCup(semi, false).cupHistory?.[0].wins).toBe(1);
  const win = advanceCup(final, true);
  expect(win.cupHistory?.[0].wins).toBe(3);
  expect(() => advanceCup(win, true)).toThrow();
  expect(() => enterCup(win, c, "race1", 42)).toThrow();
});
it("excludes wrong classes, drives and fuels", () => {
  expect(qualifies(cups[9], "kairo-d300-ec-2026")).toBe(false);
  expect(qualifies(cups[2], "kairo-d300-ec-2026")).toBe(false);
  expect(qualifies(cups[6], "kairo-d300-ec-2026")).toBe(false);
});

import { expect, it } from "vitest";
import { goals, completeGoals, redeemBlueprint, dailyPrize, monthlyPrize } from "./goals";
import { emptyProgression, parseProgression, type RaceRecord } from "./progression";
import { acquire } from "./store";
import { productionCatalog, createCatalogAvailability } from "./vehicles/availability";
import { kairoId } from "../content/vehicles/diesel-truck/kairo-d300-ec-2026";
const today = new Date(2026, 10, 30, 23, 59);
it("counts real wins by local calendar and never pays the same daily or monthly milestone twice", () => {
  let p = parseProgression(acquire(emptyProgression(), "car1", kairoId, productionCatalog));
  expect(() => redeemBlueprint(p)).toThrow();
  const g = goals(p, today, productionCatalog);
  const finish: RaceRecord = {
    won: true,
    id: "win",
    trackId: "professional",
    vehicleId: kairoId,
    distanceId: g.distance,
    etMs: 15120,
    rtMs: 230,
    trapMps: 41,
    completedAt: today.toISOString(),
  };
  expect(completeGoals(p, { ...finish, won: false }, 4).bonus).toBe(0);
  expect(() => completeGoals(p, finish, 1)).toThrow();
  for (let i = 1; i <= 4; i++) {
    const record = { ...finish, id: "win-" + i };
    const result = completeGoals({ ...p, raceHistory: [record, ...p.raceHistory] }, record, i);
    expect(result.bonus).toBe(i === 1 ? dailyPrize : i === 3 ? monthlyPrize : 0);
    p = parseProgression(result.progression);
    expect(completeGoals(p, record, i).bonus).toBe(0);
  }
  expect(goals(p, today, productionCatalog)).toMatchObject({ dailyDone: true, monthlyDone: true, blueprint: false, blueprintAvailable: false });
  expect(goals(p, new Date(2026, 11, 1))).toMatchObject({ dailyDone: false, monthlyDone: false, wins: 0 });
  const legacy = { ...p, unlocks: ["blueprint-arc"] };
  expect(goals(legacy, today, productionCatalog)).toMatchObject({ blueprint: true, blueprintAvailable: false, collection: 1, target: 1 });
  expect(() => redeemBlueprint(legacy, productionCatalog)).toThrow(/retained/);
  expect(() => redeemBlueprint(legacy, createCatalogAvailability([]))).toThrow(/retained/);
  expect(legacy.unlocks).toEqual(["blueprint-arc"]);
  expect(legacy.vehicles).toEqual(p.vehicles);
  expect(legacy.activeVehicleId).toBe("car1");
});

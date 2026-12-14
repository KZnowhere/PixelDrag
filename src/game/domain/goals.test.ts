import { expect, it } from "vitest";
import { goals, completeGoals, redeemBlueprint, dailyPrize, monthlyPrize } from "./goals";
import { emptyProgression, parseProgression, type RaceRecord } from "./progression";
import { acquire } from "./store";
const today = new Date(2026, 10, 30, 23, 59);
it("counts real wins by local calendar and never pays the same daily or monthly milestone twice", () => {
  let p = parseProgression(acquire(emptyProgression(), "car1", "vector-saloon"));
  expect(() => redeemBlueprint(p)).toThrow();
  const g = goals(p, today);
  const finish: RaceRecord = {
    won: true,
    id: "win",
    trackId: "professional",
    vehicleId: "vector-saloon",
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
  expect(goals(p, today)).toMatchObject({ dailyDone: true, monthlyDone: true, blueprint: true });
  expect(goals(p, new Date(2026, 11, 1))).toMatchObject({ dailyDone: false, monthlyDone: false, wins: 0 });
  const claimed = parseProgression(redeemBlueprint(p));
  expect(goals(claimed, today)).toMatchObject({ owned: true, collection: 2, target: 12 });
  expect(claimed.activeVehicleId).toBe("car1");
  expect(() => redeemBlueprint(claimed)).toThrow();
  expect(() => redeemBlueprint(acquire(p, "car2", "arc-sport"))).toThrow();
});

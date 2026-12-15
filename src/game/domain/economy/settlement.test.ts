import { expect, it } from "vitest";
import { createPlayerProfile, type PlayerProfile } from "../player";
import { settleFinish, verifyRaceWallet, victoryPay } from "./settlement";
import { rivals, challenge } from "../career";
import { goals } from "../goals";
import { parseProgression, type RaceRecord } from "../progression";
import { difficulties } from "../ai/difficulty";
import { cups } from "../cup";
import { acquire } from "../store";
import { enterCup } from "../../application/bracket";

const profile = createPlayerProfile("123e4567-e89b-42d3-a456-426614174000", "Driver");
const driver:PlayerProfile={...profile,progression:acquire(profile.progression!,"my-car","kairo-d300-ec-2026")};
const slip: RaceRecord = {
  id: "one",
  completedAt: new Date(2026, 1, 20, 12).toISOString(),
  trackId: "professional",
  distanceId: "quarter",
  vehicleId: "kairo-d300-ec-2026",
  rtMs: 100,
  etMs: 11300,
  trapMps: 70,
};
it("pays only competitive victories and keeps a comeback possible at zero", () => {
  const p = { ...driver, credits: 0 };
  for (const verdict of ["player", "opponent", null] as const)
    expect(settleFinish(p, slip, verdict).credits).toBe(0);
  const lost = settleFinish(p, slip, "opponent", { difficulty: 1 });
  expect(lost.credits).toBe(0);
  expect(lost.xp).toBe(15);
  const won = settleFinish(lost, { ...slip, id: "two" }, "player", { difficulty: 1 });
  expect(won.credits).toBeGreaterThanOrEqual(250);
  expect(won.ledger?.entries).toHaveLength(1);
  verifyRaceWallet(p, won);
  const replay = { ...won, progression: parseProgression({ ...won.progression, raceHistory: [] }) };
  expect(settleFinish(replay, { ...slip, id: "two" }, "player", { difficulty: 2 })).toBe(replay);
  expect(() => verifyRaceWallet(p, { ...won, credits: 123456 })).toThrow();
});
it("increases pay at every level and distance", () => {
  const pay = difficulties.map((d) => victoryPay(d.level, "quarter"));
  expect(pay).toEqual([250, 354, 500, 791, 1118, 1581, 2500]);
  expect(victoryPay(1, "half")).toBe(375);
  expect(victoryPay(1, "mile")).toBe(500);
});
it("grants first-win bonuses only once and credits a full ladder", () => {
  let p = driver;
  for (const r of rivals) {
    const offer = challenge(p.progression, r);
    const run = { ...slip, id: r.id, distanceId: r.distance };
    p = settleFinish(p, run, "player", offer);
    expect(p.progression?.raceHistory[0].prize).toBe(r.bonus);
    expect(settleFinish(p, run, "player", offer)).toBe(p);
    p = settleFinish(p, { ...run, id: r.id + "-again" }, "player", offer);
    expect(p.progression?.raceHistory[0].prize).toBe(0);
  }
  expect(p.level).toBeGreaterThan(1);
  expect(goals(p.progression!, new Date(slip.completedAt))).toMatchObject({
    dailyDone: true,
    monthlyDone: true,
    blueprint: false,
  });
  verifyRaceWallet(driver, JSON.parse(JSON.stringify(p)));
});
it("credits the final exactly once and rejects a duplicate bracket", () => {
  const cup = cups[1];
  const entry: PlayerProfile = {
    ...driver,
    progression: enterCup(driver.progression!, cup, "cup1", 123),
  };
  let p = entry;
  for (let round = 0; round < 3; round++) {
    const event = { difficulty: p.progression!.bracket!.opponents[round].difficulty, cupId: "cup1", round };
    const run = { ...slip, id: "round-" + round };
    p = settleFinish(p, run, "player", event);
    expect(p.progression?.raceHistory[0].prize).toBe(round === 2 ? cup.prize : 0);
    expect(settleFinish(p, run, "player", event)).toBe(p);
    expect(() => settleFinish(p, { ...run, id: "fake" }, "player", event)).toThrow();
  }
  verifyRaceWallet(entry, p);
  expect(p.progression?.cupHistory?.[0].wins).toBe(3);
});

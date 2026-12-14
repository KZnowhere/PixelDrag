import { describe, expect, it } from "vitest";
import { createCatalogAvailability, productionCatalog, fixtureCatalog } from "../domain/vehicles/availability";
import { vehicleRegistry } from "../domain/vehicles/catalog";
import { emptyProgression, parseProgression, type RaceRecord } from "../domain/progression";
import { acquire } from "../domain/store";
import { difficulties, difficultyConstraints } from "../domain/ai/difficulty";
import { eligibleOpponentVehicles, generateOpponent } from "../domain/ai/opponents";
import { createDifficultyOpponent } from "./ai/difficultyOpponent";
import { createMatchHost } from "./ai/match";
import { available, beaten, challenge, rivalVehicle, rivals, validateInvitation } from "../domain/career";
import { cups, buildLock, advanceCup } from "../domain/cup";
import { enterCup, cupOpponentPool } from "./bracket";
import { closeUnavailableCup } from "../domain/competitionArchive";
import { projectVehicleOwnership } from "../domain/vehicles/legacyOwnership";
import { goals, redeemBlueprint, completeGoals } from "../domain/goals";
import { createPlayerProfile } from "../domain/player";
import { settleFinish, verifyRaceWallet } from "../domain/economy/settlement";
import { createGameRuntime } from "./runtime";

const model = "prototype-rwd";
const single = createCatalogAvailability([model]); // non-fixture rules over a test-only resolved chassis
const two = createCatalogAvailability([model, "prototype-fwd"]);
const request = { raceId: "catalog-test", slot: 0, seed: 123 };
const garage = acquire(emptyProgression(), "owned-car", model, single);
const playerId = "123e4567-e89b-42d3-a456-426614174000";
const player = { ...createPlayerProfile(playerId, "Catalog Driver"), progression: garage };
const now = new Date("2026-12-14T12:00:00.000Z");
const pass: RaceRecord = { id: "race-one", vehicleId: model, trackId: "professional", distanceId: "quarter",
  etMs: 13000, rtMs: 200, trapMps: 45, completedAt: now.toISOString() };
const open = cups.find(c => c.id === "open")!;

describe("VC07 released opponent selection", () => {
  it("keeps all seven levels empty with zero released models", () => {
    for (const level of difficulties) {
      expect(difficultyConstraints(level.level, {}, productionCatalog).vehicleIds).toEqual([]);
      expect(() => createDifficultyOpponent(request, level.level, "professional", "quarter", "pro",
        undefined, undefined, productionCatalog)).toThrow("No eligible");
    }
    expect(eligibleOpponentVehicles({}, undefined, productionCatalog)).toEqual([]);
    expect(() => generateOpponent(request, productionCatalog)).toThrow("No eligible");
  });

  it("uses the single model at every level with deterministic real parts and tune", () => {
    const opponents = difficulties.map(d => createDifficultyOpponent(request, d.level, "professional", "quarter",
      "pro", undefined, undefined, single));
    expect(opponents.every(a => a.definition.configuration.vehicleId === model)).toBe(true);
    expect(opponents[0].build?.installed).toEqual([]);
    const top = opponents[6], build = top.build!;
    expect(build.installed.length).toBeGreaterThan(0);
    expect(build.spent + top.definition.conversionCost).toBeLessThanOrEqual(difficulties[6].conversionBudget);
    expect(build.setup.rearTire.pressureKpa).toBe(build.tune.rear);
    expect(build.setup.powertrain.massKg).toBeLessThan(vehicleRegistry.resolveConfiguration(top.definition.configuration).massKg);
    const again = createDifficultyOpponent(request, 7, "professional", "quarter", "pro", undefined, undefined, single);
    expect(again.build).toEqual(build);
    expect(again.plan).toEqual(top.plan);
    expect(createMatchHost({ seed: 123, difficulty: 7 }, "professional", "quarter", single).initial.definition.configuration.vehicleId).toBe(model);
  });

  it("filters multiple models and never silently relaxes an explicit archetype or fixed chassis", () => {
    expect(difficultyConstraints(1, {}, two).vehicleIds).toEqual([model, "prototype-fwd"]);
    expect(eligibleOpponentVehicles({ drivetrains: ["FWD"] }, undefined, two).map(v => v.configuration.vehicleId)).toEqual(["prototype-fwd"]);
    expect(() => createDifficultyOpponent(request, 7, "professional", "quarter", "pro", "awd-launch", undefined, single)).toThrow("No eligible");
    expect(() => createDifficultyOpponent(request, 7, "professional", "quarter", "pro", undefined, "prototype-fwd", single)).toThrow("unavailable");
    const fixed = createDifficultyOpponent(request, 7, "professional", "quarter", "pro", undefined, model, single);
    expect(fixed.build).toBeNull(); // class/cup stock rules
  });
});

describe("VC07 career, rewards and cups with limited content", () => {
  it("keeps career IDs and rewards but resolves all seven invitations from the single available model", () => {
    expect(rivalVehicle(rivals[0], productionCatalog)).toBeNull();
    expect(available(garage, rivals[0], productionCatalog)).toBe(false);
    expect(available(emptyProgression(), rivals[0], single)).toBe(false);
    let p = player;
    for (const r of rivals) {
      const invite = challenge(p.progression, r, single);
      expect(invite.fixedVehicle).toBe(model);
      validateInvitation(p.progression, invite, r.distance, single);
      const finish = { ...pass, id: r.id, distanceId: r.distance };
      const next = settleFinish(p, finish, "player", invite, single);
      expect(next.progression?.raceHistory[0].prize).toBe(r.bonus);
      expect(beaten(next.progression!, r)).toBe(true);
      expect(settleFinish(next, finish, "player", invite, single)).toBe(next);
      verifyRaceWallet(p, next, single);
      p = { ...next, progression: next.progression! };
    }
    expect(p.progression.unlocks).not.toContain("blueprint-arc");
  });

  it("counts released collection entries and retains unavailable blueprint entitlement", () => {
    const old = { ...garage, unlocks: ["blueprint-arc"] };
    expect(goals(old, now, productionCatalog)).toMatchObject({ collection: 0, target: 0, blueprint: true, blueprintAvailable: false });
    expect(goals(old, now, single)).toMatchObject({ collection: 1, target: 1 });
    expect(() => redeemBlueprint(old, single)).toThrow("retained");
    const result = completeGoals({ ...garage, raceHistory: [{ ...pass, won: true }] }, { ...pass, won: true }, 3, single);
    expect(result.progression.unlocks).not.toContain("blueprint-arc");
    expect(old.unlocks).toEqual(["blueprint-arc"]);
  });

  it("creates seven independently seeded stock entrants with just one released model", () => {
    const entered = parseProgression(enterCup(garage, open, "one-model-cup", 42, single));
    expect(entered.bracket?.field).toHaveLength(7);
    expect(entered.bracket?.field.every(o => o.vehicle === model)).toBe(true);
    expect(new Set(entered.bracket?.field.map(o => o.seed)).size).toBe(7);
    expect(projectVehicleOwnership(entered, single).blockedEvent).toBe(false);
    expect(cupOpponentPool(open, productionCatalog)).toEqual([]);
    expect(cupOpponentPool(cups.find(c => c.id === "FWD")!, single)).toEqual([]);
    expect(() => enterCup(garage, open, "empty-cup", 42, productionCatalog)).toThrow("unavailable");
    expect(() => enterCup(garage, cups.find(c => c.id === "FWD")!, "wrong-class", 42, single)).toThrow("Ineligible");
    expect(advanceCup(entered, true).bracket?.round).toBe(1);
  });

  it("blocks archived event races, preserves completed rounds and never produces a reward on explicit closure", () => {
    const car = garage.vehicles[0];
    const field = Array.from({ length: 7 }, (_, i) => ({ vehicle: i === 1 ? "prototype-fwd" : model, seed: i + 1, difficulty: 1 as const }));
    const locked = parseProgression({ ...garage, bracket: { version: 1, id: "old-cup", cup: "open",
      owner: car.id, lock: buildLock(car), round: 1, field, opponents: [field[0], field[2], field[3]] } });
    expect(projectVehicleOwnership(locked, single).blockedEvent).toBe(true);
    expect(() => closeUnavailableCup(locked, "old-cup", two)).toThrow("no longer matches");
    const saved = { ...player, progression: locked };
    expect(() => settleFinish(saved, pass, "player", { difficulty: 1, cupId: "old-cup", round: 1 }, single)).toThrow("Unavailable");
    const runtime = createGameRuntime(console.error, "retain", single);
    runtime.restoreProgress({ ...runtime.getProgress(), player: saved });
    runtime.start();
    runtime.prepareBurnout();
    expect(runtime.getSnapshot().status).toBe("paused");
    expect(() => runtime.configureOpponent({ seed: 3, difficulty: 1, competitive: true, cupId: "old-cup", round: 1, fixedVehicle: model })).toThrow("unavailable");
    const closed = parseProgression(closeUnavailableCup(locked, "old-cup", single));
    expect(closed.bracket).toBeUndefined();
    expect(closed.cupHistory?.[0]).toEqual({ id: "old-cup", cup: "open", wins: 1 });
    expect(closed.raceHistory).toEqual(locked.raceHistory);
    expect(() => closeUnavailableCup(closed, "old-cup", single)).toThrow();
    expect(saved.credits).toBe(player.credits);
    expect(fixtureCatalog.listVehicles()).toHaveLength(11);
  });
});

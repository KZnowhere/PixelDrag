import { describe, expect, it } from "vitest";
import { createDifficultyOpponent } from "./ai/difficultyOpponent";
import { createMatchHost } from "./ai/match";
import { cupOpponentPool, enterCup } from "./bracket";
import { difficulties } from "../domain/ai/difficulty";
import { available, challenge, rivals, validateInvitation, beaten } from "../domain/career";
import { assertCupEdit, buildLock, cupById, qualifies } from "../domain/cup";
import { settleFinish, verifyRaceWallet } from "../domain/economy/settlement";
import { createPlayerProfile } from "../domain/player";
import { emptyProgression, parseProgression, type PlayerProgression, type RaceRecord } from "../domain/progression";
import { acquire, applyAppearance, compatible, equipmentSlot, equipRims, parts, partRegistry, stock, toggle } from "../domain/store";
import { calibrate } from "../domain/tuning";
import { fitted, replace } from "../domain/workshop";
import { rating } from "../domain/performance";
import { vehicleRegistry } from "../domain/vehicles/catalog";
import { productionCatalog } from "../domain/vehicles/availability";
import { rimSelection, wheelCatalog } from "../domain/parts/wheels";
import { kairoId } from "../content/vehicles/diesel-truck/kairo-d300-ec-2026";

const factory = () => acquire(emptyProgression(), "truck", kairoId, productionCatalog);
const item = (id: string) => parts.find(p => p.id === id)!;
const reload = (p: PlayerProgression) => parseProgression(JSON.parse(JSON.stringify(p)));
const request = { raceId: "factory-only-ai", slot: 0, seed: 2026 };
const profile = (p: PlayerProgression) => ({ ...createPlayerProfile("123e4567-e89b-42d3-a456-426614174000", "FR06"), progression: p });
const finish = (id: string, distanceId: RaceRecord["distanceId"] = "quarter"): RaceRecord => ({
  id, vehicleId: kairoId, trackId: "professional", distanceId, rtMs: 180, etMs: 18000,
  trapMps: 36, completedAt: "2026-12-15T00:00:00.000Z",
});

describe("FR06 factory-only competition contracts", () => {
  it("generates all seven AI levels deterministically from released configurations and actual compatible hardware", () => {
    const chassis = vehicleRegistry.getVehicle(kairoId);
    const base = factory();
    const snapshot = JSON.stringify(base);
    for (const d of difficulties) {
      const make = () => createDifficultyOpponent(request, d.level, "professional", "quarter", "pro", undefined, undefined, productionCatalog);
      const ai = make(), again = make();
      expect(ai.definition).toEqual(again.definition);
      expect(ai.plan).toEqual(again.plan);
      expect(ai.build).toEqual(again.build);
      expect(ai.definition.configuration.vehicleId).toBe(kairoId);
      const build = ai.build!;
      let p = reload(replace(base, { ...base.vehicles[0], configuration: ai.definition.configuration }));
      let cost = 0;
      const slots = new Set<string>();
      for (const id of build.installed) {
        const part = item(id);
        expect(partRegistry.get(id).kind).not.toBe("COSMETIC");
        expect(compatible(chassis, part, p.vehicles[0])).toBe(true);
        expect(slots.has(equipmentSlot(part))).toBe(false);
        slots.add(equipmentSlot(part));
        cost += part.price;
        p = toggle(stock(p, part, 1), p.vehicles[0], part, productionCatalog);
      }
      p = reload(replace(p, { ...p.vehicles[0], tune: build.tune }));
      expect(cost).toBe(build.spent);
      expect(cost + ai.definition.conversionCost).toBeLessThanOrEqual(d.conversionBudget);
      expect(calibrate(fitted(kairoId, p), p.vehicles[0].tune)).toEqual(build.setup);
      if (d.level === 1) expect(build.installed).toEqual([]);
    }
    expect(JSON.stringify(base)).toBe(snapshot);
  });

  it("preserves the seven-rival ladder, fixed invitations and one-time career bonuses on a manually upgraded truck", () => {
    const base = factory(), turbo = item("kd-vgt");
    const upgraded = reload(toggle(stock(base, turbo, 1), base.vehicles[0], turbo, productionCatalog));
    let player = profile(upgraded);
    expect(available(player.progression, rivals[1], productionCatalog)).toBe(false);
    for (const r of rivals) {
      const invite = challenge(player.progression, r, productionCatalog);
      expect(invite).toEqual({ rival: r.id, seed: r.seed, difficulty: r.difficulty, fixedVehicle: kairoId });
      validateInvitation(player.progression, invite, r.distance, productionCatalog);
      expect(() => validateInvitation(player.progression, { ...invite, seed: r.seed + 1 }, r.distance, productionCatalog)).toThrow("Invalid rival invitation");
      const host = createMatchHost(invite, "professional", r.distance, productionCatalog);
      expect(host.initial.definition.configuration.vehicleId).toBe(kairoId);
      expect(host.initial.build).toBeDefined();
      const result = finish("fr06-rival-" + r.id, r.distance);
      const next = settleFinish(player, result, "player", invite, productionCatalog);
      expect(next.progression!.raceHistory[0].prize).toBe(r.bonus);
      expect(beaten(next.progression!, r)).toBe(true);
      expect(next.progression!.vehicles).toEqual(upgraded.vehicles);
      expect(next.progression!.parts).toEqual(upgraded.parts);
      expect(settleFinish(next, result, "player", invite, productionCatalog)).toBe(next);
      verifyRaceWallet(player, next, productionCatalog);
      player = { ...next, progression: next.progression! };
    }
  });

  it("keeps rating, eligibility and mechanical lock independent of cosmetics but not hardware or tuning", () => {
    const base = factory();
    const tip = item("titanium"), turbo = item("kd-vgt");
    let cosmetic: PlayerProgression = toggle(stock(base, tip, 1), base.vehicles[0], tip, productionCatalog);
    cosmetic = stock(cosmetic, wheelCatalog[0], 1);
    cosmetic = equipRims(cosmetic, cosmetic.vehicles[0], "both", rimSelection("wheel_01"), productionCatalog);
    cosmetic = reload(applyAppearance(cosmetic, cosmetic.vehicles[0], { hood: 1, kit: 2, chute: 1 }, productionCatalog));
    expect(rating(kairoId, cosmetic)).toEqual(rating(kairoId, base));
    expect(buildLock(cosmetic.vehicles[0])).toBe(buildLock(base.vehicles[0]));
    for (const cup of ["stock", "street", "pro", "diesel", "turbo", "RWD", "AWD", "open"])
      expect(qualifies(cupById(cup), kairoId, cosmetic)).toBe(qualifies(cupById(cup), kairoId, base));
    const upgraded = reload(toggle(stock(cosmetic, turbo, 1), cosmetic.vehicles[0], turbo, productionCatalog));
    const tuned = reload(replace(cosmetic, { ...cosmetic.vehicles[0], tune: { height: -20 } }));
    for (const changed of [upgraded, tuned]) {
      expect(qualifies(cupById("stock"), kairoId, changed)).toBe(false);
      expect(buildLock(changed.vehicles[0])).not.toBe(buildLock(base.vehicles[0]));
    }
    expect(cupOpponentPool(cupById("FWD"), productionCatalog)).toEqual([]);
    expect(cupOpponentPool(cupById("AWD"), productionCatalog)).toEqual([]);
  });

  it("uses a repeatable stock cup field, preserves cosmetic edits, and settles each round once", () => {
    const base = factory(), cup = cupById("stock");
    const first = reload(enterCup(base, cup, "fr06-stock", 33, productionCatalog));
    const again = reload(enterCup(base, cup, "fr06-stock", 33, productionCatalog));
    expect(first.bracket).toEqual(again.bracket);
    const bracket = first.bracket!;
    expect(bracket.field.map(o => o.vehicle)).toEqual(Array(7).fill(kairoId));
    expect(new Set(bracket.field.map(o => o.seed)).size).toBe(7);
    for (const o of bracket.opponents) {
      const fixed = createDifficultyOpponent(request, o.difficulty, "professional", "quarter", "pro", undefined, o.vehicle, productionCatalog);
      expect(fixed.build).toBeNull();
      expect(fixed.definition.configuration).toMatchObject(vehicleRegistry.stockConfiguration(kairoId));
    }
    const tip = item("titanium"), turbo = item("kd-vgt");
    const withTip = reload(toggle(stock(first, tip, 1), first.vehicles[0], tip, productionCatalog));
    const styled = reload(applyAppearance(withTip, withTip.vehicles[0], { hood: 1 }, productionCatalog));
    expect(styled.bracket).toEqual(bracket);
    expect(() => assertCupEdit(first, styled)).not.toThrow();
    expect(() => toggle(stock(styled, turbo, 1), styled.vehicles[0], turbo, productionCatalog)).toThrow("Cup build is locked");
    let player = profile(styled);
    for (let round = 0; round < 3; round++) {
      const rules = { cupId: bracket.id, round, difficulty: bracket.opponents[round].difficulty };
      const result = finish("fr06-round-" + round);
      const next = settleFinish(player, result, "player", rules, productionCatalog);
      expect(next.progression!.raceHistory[0].prize).toBe(round === 2 ? cup.prize : 0);
      expect(settleFinish(next, result, "player", rules, productionCatalog)).toBe(next);
      verifyRaceWallet(player, next, productionCatalog);
      player = { ...next, progression: next.progression! };
    }
    expect(player.progression.bracket).toBeUndefined();
    expect(player.progression.cupHistory?.[0]).toEqual({ id: bracket.id, cup: cup.id, wins: 3 });
    expect(player.progression.vehicles).toEqual(styled.vehicles);
  }, 60000);
});

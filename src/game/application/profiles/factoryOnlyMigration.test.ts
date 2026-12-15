import { describe, expect, it, vi } from "vitest";
import { createPlayerProfile } from "../../domain/player";
import { emptyProgression, parseProgression, type PlayerProgression } from "../../domain/progression";
import { acquire, appearance, parts, stock, quantity, reserved } from "../../domain/store";
import { historicalLoadouts } from "../../domain/vehicles/historicalLoadouts.testSupport";
import { conversionPreview, fitted } from "../../domain/workshop";
import { calibrate } from "../../domain/tuning";
import { planTransaction, type TransactionRequest } from "../../domain/economy/ledger";
import { buildLock, cupById } from "../../domain/cup";
import { encodeCupLock } from "../../domain/parts/cupLock";
import { productionCatalog } from "../../domain/vehicles/availability";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { makeSave, parseBackup, type SaveDocument } from "../save/schema";
import { migrateVehicleSave } from "../save/vehicleMigration";
import { defaultBindings } from "../input/bindings";
import { defaultSettings } from "../settings";
import { createLocalStorageSaveProvider, PROFILE_STORAGE_KEY, type ProfileLock } from "../../infrastructure/save/localStorageSaveProvider";
import { createProfileRepository } from "./repository";
import { migrateLegacySave } from "./migration";
import { createProfileSession } from "./session";
import { createGameRuntime } from "../runtime";

const id = "123e4567-e89b-42d3-a456-426614174000";
const otherId = "123e4567-e89b-42d3-a456-426614174001";
const time = new Date("2026-12-15T00:00:00.000Z");
const later = new Date("2026-12-16T00:00:00.000Z");
const pass = { id: "pending-final", vehicleId: kairoId, trackId: "professional" as const,
  distanceId: "quarter" as const, rtMs: 180, etMs: 14000, trapMps: 45, completedAt: time.toISOString() };

// Reconstruct the serialized shape written by the PRE-FR03 planner, not the new
// individual-fit helper. Historical fixtures only; no runtime recipe lookup.
// Source: e9fd90557494d9198b56eeb20e0f848ef8639e83 kairoBuilds.ts.
function legacy(index: number) {
  const recipe = historicalLoadouts[index];
  const base = acquire(emptyProgression(), "truck", kairoId, productionCatalog);
  const old = base.vehicles[0];
  const conversion = conversionPreview({ ...old, installed: [] }, {
    engineId: "kd30-t", transmissionId: recipe.transmissionId, layout: "RWD",
  });
  const car = { ...old, configuration: conversion.configuration, installed: recipe.items, tune: recipe.tune, style: recipe.style };
  let garage: PlayerProgression = { ...base, vehicles: [car] };
  let amount = conversion.cost;
  for (const partId of recipe.items) {
    const part = parts.find(p => p.id === partId)!;
    if (quantity(garage, part) < reserved(garage, part)) {
      garage = stock(garage, part, 1);
      amount += part.price;
    }
  }
  // Preserve spare inventory, a user-named tuning preset, a saved conversion,
  // and prior competition records independently of the removed bundled offer.
  garage = stock(garage, parts.find(p => p.id === "ecu")!, 1);
  const progression = parseProgression({ ...garage,
    builds: [{ id: "my-build", vehicleId: car.id, configuration: car.configuration }],
    tuningPresets: [{ id: "my-tune", vehicleId: car.id, name: "Quarter custom", values: recipe.tune }],
    reputation: 20, achievements: ["first-race"], unlocks: ["garage", "rival-v1-quay"],
    raceHistory: [{ ...pass, id: "old-race", won: true, rival: "quay" }],
    cupHistory: [{ id: "old-cup", cup: "diesel", wins: 1 }],
  });
  const purchase = planTransaction(60000, undefined, { id: "factory-buy", reference: kairoId,
    kind: "vehiclePurchase", amount: 12500 }, time.toISOString());
  const spare = planTransaction(purchase.balance, purchase.ledger, { id: "spare-ecu", reference: "ecu",
    kind: "partPurchase", amount: parts.find(p => p.id === "ecu")!.price }, time.toISOString());
  const command: TransactionRequest = { id: "old-bundle", reference: car.id, kind: "service", amount };
  const paid = amount > 0 ? planTransaction(spare.balance, spare.ledger, command, time.toISOString()) : spare;
  const doc = makeSave({ player: { ...createPlayerProfile(id, "Legacy Driver"), credits: paid.balance,
    ledger: paid.ledger, level: 3, xp: 1000, progression,
    stats: { racesCompleted: 1, wins: 1, losses: 0, bestQuarterMileMs: 14000, totalDistanceM: 402.336 },
  }, bindings: defaultBindings, settings: defaultSettings }, time);
  return { doc, command, receipt: paid.receipt };
}
function memory() {
  const data = new Map<string, string>();
  const storage = { getItem: (key: string) => data.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => { data.set(key, value); }) };
  let queue = Promise.resolve();
  const lock: ProfileLock = { run: <T>(_name: string, operation: () => T) => {
    const result = queue.then(operation);
    queue = result.then(() => {}, () => {});
    return result;
  } };
  const provider = () => createLocalStorageSaveProvider({ storage: () => storage, lock });
  const repo = () => createProfileRepository(provider(), productionCatalog);
  return { data, storage, provider, repo };
}
function withPending(doc: SaveDocument) {
  const player = doc.progress.player!, p = player.progression!, cup = cupById("open");
  const field = Array.from({ length: 7 }, (_, i) => ({ vehicle: kairoId, seed: i + 1, difficulty: 1 as const }));
  const locked = parseProgression({ ...p, bracket: { version: 1, id: "paid-open", cup: cup.id, owner: "truck",
    lock: encodeCupLock(p.vehicles[0]), round: 2, field, opponents: [field[0], field[2], field[3]] } });
  const paid = planTransaction(player.credits, player.ledger, { id: "paid-open", kind: "service",
    reference: cup.id, amount: cup.fee }, time.toISOString());
  return makeSave({ ...doc.progress, player: { ...player, progression: locked, credits: paid.balance, ledger: paid.ledger,
    pendingRace: { playerId: id, pass, outcome: "player", rules: { difficulty: 1, cupId: "paid-open", round: 2 } },
  } }, time);
}

describe("FR07 legacy complete-build saves", () => {
  it.each([0, 1, 2, 3])("loads historical configuration %s through supported save versions without resetting it", index => {
    const { doc } = legacy(index);
    const p = doc.progress.player!.progression!;
    const car = p.vehicles[0];
    for (const version of [0, 1, 2]) {
      const raw = version === 0 ? { version, savedAt: doc.savedAt, ...doc.progress } : { ...doc, version };
      const bytes = JSON.stringify(raw);
      const migrated = migrateVehicleSave(raw, productionCatalog);
      expect(migrated.document).toEqual(doc);
      expect(migrated.ownership.playable).toEqual(p.vehicles);
      expect(migrated.ownership.archived).toEqual([]);
      expect(migrated.ownership.savedActiveId).toBe(car.id);
      expect(migrated.ownership.preferredPlayableId).toBe(car.id);
      expect(migrateVehicleSave(migrated.document, productionCatalog)).toEqual(migrated);
      expect(JSON.stringify(raw)).toBe(bytes);
      expect(parseBackup(JSON.stringify(migrated.document))).toEqual(doc);
      const loaded = migrated.document.progress.player!.progression!;
      expect(appearance(loaded.vehicles[0])).toEqual(appearance(car));
      expect(calibrate(fitted(kairoId, loaded), loaded.vehicles[0].tune)).toEqual(calibrate(fitted(kairoId, p), car.tune));
    }
  });

  it("migrates current and backup once, then reads without rewriting storage", async () => {
    const f = memory(), { doc } = legacy(2);
    const backup = makeSave({ ...doc.progress, player: { ...doc.progress.player!, name: "Earlier Driver" } }, time);
    const source = { revision: 3, current: doc, backup };
    const reader = { read: vi.fn(async () => source) };
    const first = await migrateLegacySave(reader, f.provider());
    expect(first.profiles[0]).toEqual({ id, current: doc, backup });
    const bytes = f.data.get(PROFILE_STORAGE_KEY);
    expect(await f.repo().read()).toEqual(first);
    expect(await migrateLegacySave(reader, f.provider())).toEqual(first);
    expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(bytes);
    expect(f.storage.setItem).toHaveBeenCalledOnce();
    expect(reader.read).toHaveBeenCalledOnce();
    expect(source).toEqual({ revision: 3, current: doc, backup });
  });

  it("retains old paid service receipts without rerunning the retired bundle", async () => {
    const f = memory(), repo = f.repo(), { doc, command, receipt } = legacy(3);
    await repo.importProfile(0, doc);
    const bytes = f.data.get(PROFILE_STORAGE_KEY);
    const replay = await repo.transact(0, id, command, later, () => { throw Error("Retired callback must never run"); });
    expect(replay.replayed).toBe(true);
    expect(replay.receipt).toEqual(receipt);
    expect((await repo.get(id))!.current).toEqual(doc);
    expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(bytes);
    await expect(repo.transact(1, id, { ...command, id: "new-bundle", amount: 1 }, later,
      p => stock(p, parts.find(part => part.id === "ecu")!, 1))).rejects.toThrow("Inventory changes require a valid parts transaction");
    expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(bytes);
  });

  it("imports, switches profiles, and restores a same-wallet backup without changing the old truck", async () => {
    const f = memory(), repo = f.repo(), { doc } = legacy(1);
    const runtime = createGameRuntime(console.error, "retain", productionCatalog);
    const session = createProfileSession(runtime, repo, () => later, { guest: true, availability: productionCatalog });
    await session.initialize();
    await session.restore(doc);
    expect(runtime.getSnapshot().selectedVehicleId).toBe(kairoId);
    expect(runtime.getProgress().player).toEqual(doc.progress.player);
    await session.create(otherId, "Other Driver");
    expect(runtime.getProgress().player?.progression?.vehicles).toEqual([]);
    await session.select(id);
    expect(runtime.getProgress().player).toEqual(doc.progress.player);
    const first = await repo.read();
    const renamed = makeSave({ ...doc.progress, player: { ...doc.progress.player!, name: "Renamed Driver" } }, later);
    const updated = await repo.save(first.revision, id, renamed);
    expect((await repo.get(id))!.backup).toEqual(doc);
    await repo.restore(updated.revision, id, parseBackup(JSON.stringify(doc)));
    expect((await repo.get(id))!.current).toEqual(doc);
    expect((await repo.get(otherId))!.current.progress.player!.progression!.vehicles).toEqual([]);
  });

  it("keeps a paid final and pending reward, then claims exactly once without resetting the car", async () => {
    const f = memory(), repo = f.repo(), doc = withPending(legacy(3).doc);
    const player = doc.progress.player!, p = player.progression!;
    expect(p.bracket).toMatchObject({ version: 2, id: "paid-open", round: 2, lock: buildLock(p.vehicles[0]) });
    await repo.importProfile(0, parseBackup(JSON.stringify(doc)));
    expect((await repo.get(id))!.current).toEqual(doc);
    const before = f.data.get(PROFILE_STORAGE_KEY);
    const dropped = makeSave({ ...doc.progress, player: { ...player, pendingRace: undefined } }, later);
    await expect(repo.restore(1, id, dropped)).rejects.toThrow("Claim pending race reward");
    expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(before);
    const paid = await repo.claimRace(1, id, pass.id, later);
    expect(paid.replayed).toBe(false);
    expect(paid.record.prize).toBe(cupById("open").prize);
    const saved = (await repo.get(id))!.current.progress.player!;
    expect(saved.pendingRace).toBeUndefined();
    expect(saved.progression!.bracket).toBeUndefined();
    expect(saved.progression!.cupHistory?.[0]).toEqual({ id: "paid-open", cup: "open", wins: 3 });
    expect(saved.progression!.vehicles).toEqual(p.vehicles);
    expect(saved.progression!.parts).toEqual(p.parts);
    expect(saved.progression!.tuningPresets).toEqual(p.tuningPresets);
    expect(saved.credits).toBe(player.credits + paid.record.reward!);
    const bytes = f.data.get(PROFILE_STORAGE_KEY);
    expect((await repo.claimRace(1, id, pass.id, later)).replayed).toBe(true);
    await expect(repo.restore(2, id, doc)).rejects.toThrow("Cannot restore a settled or historical pending race");
    expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(bytes);
  });

  it("rejects a corrupt installed part and does not overwrite storage", async () => {
    const f = memory(), repo = f.repo(), { doc } = legacy(1);
    await repo.importProfile(0, doc);
    const bytes = f.data.get(PROFILE_STORAGE_KEY);
    const corrupt = JSON.parse(JSON.stringify(doc));
    corrupt.progress.player.progression.vehicles[0].installed.push("removed-unknown-part");
    expect(() => migrateVehicleSave(corrupt, productionCatalog)).toThrow();
    await expect(repo.restore(1, id, corrupt)).rejects.toThrow();
    expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(bytes);
    expect((await repo.get(id))!.current).toEqual(doc);
  });
});

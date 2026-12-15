import { describe, expect, it, vi } from "vitest";
import { createPlayerProfile } from "../../domain/player";
import { emptyProgression, parseProgression } from "../../domain/progression";
// Historical data only; no live prototype registry is needed to construct the save.
import { createCatalogAvailability, productionCatalog } from "../../domain/vehicles/availability";
import { projectVehicleOwnership } from "../../domain/vehicles/legacyOwnership";
import { planTransaction, type TransactionRequest } from "../../domain/economy/ledger";
import { buildLock, cupById } from "../../domain/cup";
import { enterCup } from "../bracket";
import { createLocalStorageSaveProvider, PROFILE_STORAGE_KEY, type ProfileLock } from "../../infrastructure/save/localStorageSaveProvider";
import { defaultBindings } from "../input/bindings";
import { defaultSettings } from "../settings";
import { makeSave, type SaveDocument } from "../save/schema";
import { migrateVehicleSave } from "../save/vehicleMigration";
import { createGameRuntime } from "../runtime";
import { createProfileRepository } from "./repository";
import { createProfileSession } from "./session";
import { migrateLegacySave } from "./migration";
import { SaveConflictError } from "../save/storage";

const id = "123e4567-e89b-42d3-a456-426614174000";
const otherId = "123e4567-e89b-42d3-a456-426614174001";
const time = new Date("2026-01-02T00:00:00.000Z");
const model = "prototype-rwd";
const configuration = { vehicleId: model, engineId: "petrol-i6-turbo", transmissionId: "manual-6-sport" };
const purchase: TransactionRequest = { id: "legacy-purchase", kind: "vehiclePurchase", reference: model, amount: 2000 };
const payment = planTransaction(15000, undefined, purchase, time.toISOString());
const archivedCar = { id: "legacy-owned", configuration, installed: ["sport"], style: { paint: 2 }, tune: { final: 3.5 } };
const progression = parseProgression({
  ...emptyProgression(), activeVehicleId: archivedCar.id, vehicles: [archivedCar],
  parts: [{ id: "sport", partId: "sport", quantity: 2 }],
  builds: [{ id: "saved-build", vehicleId: archivedCar.id, configuration }],
  tuningPresets: [{ id: "saved-tune", vehicleId: archivedCar.id, name: "Quarter", values: { final: 3.5 } }],
  reputation: 21, achievements: ["first-race"], unlocks: ["garage"],
  raceHistory: [{ id: "old-race", vehicleId: model, trackId: "professional", distanceId: "quarter",
    rtMs: 200, etMs: 14000, trapMps: 40, completedAt: time.toISOString(), won: true }],
  cupHistory: [{ id: "old-cup", cup: "open", wins: 2 }],
});
const doc = makeSave({ player: { ...createPlayerProfile(id, "Legacy Driver"), credits: payment.balance,
  ledger: payment.ledger, level: 4, xp: 1200, progression,
  stats: { racesCompleted: 1, wins: 1, losses: 0, bestQuarterMileMs: 14000, totalDistanceM: 402.336 },
}, bindings: defaultBindings, settings: defaultSettings }, time);
const change = (p: typeof progression, base: SaveDocument = doc) =>
  makeSave({ ...base.progress, player: { ...base.progress.player!, progression: p } }, time);
const emptyDoc = change(emptyProgression());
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

describe("VC06 versioned legacy vehicle migration", () => {
  it.each([0, 1, 2])("preserves full ownership and wallet from save format %s, idempotently", version => {
    const raw = version === 0 ? { version, savedAt: doc.savedAt, ...doc.progress } : { ...doc, version };
    const original = JSON.stringify(raw);
    const migrated = migrateVehicleSave(raw);
    expect(migrated.policyVersion).toBe(2);
    expect(migrated.document).toEqual(doc);
    expect(migrated.ownership.archived).toEqual(progression.vehicles);
    expect(migrated.ownership.archivedBuilds).toEqual(progression.builds);
    expect(migrated.ownership.archivedPresets).toEqual(progression.tuningPresets);
    expect(migrated.ownership.savedActiveId).toBe(archivedCar.id);
    expect(migrated.ownership.preferredPlayableId).toBeNull();
    expect(migrateVehicleSave(migrated.document)).toEqual(migrated);
    expect(JSON.stringify(raw)).toBe(original);
  });

  it("does not rewrite current or backup just because the catalog changed", async () => {
    const f = memory(), repo = f.repo();
    const old = makeSave({ ...doc.progress, player: { ...doc.progress.player!, name: "Old Driver" } }, time);
    const source = { revision: 3, current: doc, backup: old };
    const reader = { read: vi.fn(async () => source) };
    const first = await migrateLegacySave(reader, f.provider());
    const raw = f.data.get(PROFILE_STORAGE_KEY);
    expect(first.profiles[0]).toEqual({ id, current: doc, backup: old });
    expect(await f.repo().read()).toEqual(first);
    expect(await migrateLegacySave(reader, f.provider())).toEqual(first);
    expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(raw);
    expect(f.storage.setItem).toHaveBeenCalledOnce();
    expect(reader.read).toHaveBeenCalledOnce();
    expect(source).toEqual({ revision: 3, current: doc, backup: old });
    expect((await repo.get(id))?.current.progress.player?.ledger).toEqual(payment.ledger);
  });

  it("rejects unknown definitions without writing or replacing the affected save", async () => {
    const f = memory();
    const bad = JSON.parse(JSON.stringify(doc));
    bad.progress.player.progression.vehicles[0].configuration.vehicleId = "unknown-model";
    const source = { read: async () => ({ revision: 1, current: bad, backup: doc }) };
    await expect(migrateLegacySave(source, f.provider())).rejects.toThrow();
    expect(f.storage.setItem).not.toHaveBeenCalled();
    expect(f.data.has(PROFILE_STORAGE_KEY)).toBe(false);
    expect(bad.progress.player.progression.vehicles[0].configuration.vehicleId).toBe("unknown-model");
  });

  it("retains the entire locked event and assesses all seven opponent IDs, not just finalists", () => {
    const field = Array.from({ length: 7 }, (_, i) => ({ vehicle: i === 1 ? "prototype-fwd" : model,
      seed: i + 1, difficulty: 1 as const }));
    const event = { version: 1 as const, id: "locked-cup", cup: "open", owner: archivedCar.id,
      lock: buildLock(archivedCar), round: 0, field, opponents: [field[0], field[2], field[3]] };
    const locked = parseProgression({ ...progression, bracket: event });
    const saved = change(locked);
    const availability = productionCatalog;
    const result = migrateVehicleSave(saved, availability);
    expect(result.ownership.archived).toEqual([archivedCar]);
    expect(result.ownership.blockedEvent).toBe(true);
    expect(result.document).toEqual(saved);
    expect(projectVehicleOwnership(locked, productionCatalog).blockedEvent).toBe(true);
    expect(()=>createCatalogAvailability([model,"prototype-fwd"])).toThrow("Unknown catalog ID");
  });
});

describe("VC06 archive and recovery write boundaries", () => {
  it("preserves archived vehicles, builds and presets on ordinary save and explicit restore", async () => {
    const f = memory(), repo = f.repo();
    await expect(repo.create(0, doc)).rejects.toThrow("unavailable");
    await repo.importProfile(0, doc);
    const raw = f.data.get(PROFILE_STORAGE_KEY);
    await expect(repo.save(1, id, emptyDoc)).rejects.toThrow("archived vehicle");
    await expect(repo.restore(1, id, emptyDoc)).rejects.toThrow("archived vehicle");
    await expect(repo.save(1, id, change({ ...progression, vehicles: [{ ...archivedCar, style: { paint: 3 } }] }))).rejects.toThrow("archived vehicle");
    await expect(repo.save(1, id, change({ ...progression, builds: [] }))).rejects.toThrow("archived build");
    await expect(repo.restore(1, id, change({ ...progression, tuningPresets: [] }))).rejects.toThrow("archived tuning preset");
    expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(raw);
    const renamed = makeSave({ ...doc.progress, player: { ...doc.progress.player!, name: "Renamed" } }, time);
    await repo.save(1, id, renamed);
    expect((await f.repo().get(id))?.backup).toEqual(doc);
    expect((await f.repo().get(id))?.current).toEqual(renamed);
    await repo.restore(2, id, doc);
    expect((await f.repo().get(id))?.current).toEqual(doc);
  });

  it("allows explicit historical ownership recovery but never an ordinary hidden-car grant", async () => {
    const f = memory(), repo = f.repo();
    await repo.importProfile(0, emptyDoc);
    await expect(repo.save(1, id, doc)).rejects.toThrow("unavailable");
    await repo.restore(1, id, doc);
    expect((await repo.get(id))?.current).toEqual(doc);
    expect((await repo.get(id))?.backup).toEqual(emptyDoc);
    const rollback = makeSave({ ...doc.progress, player: { ...doc.progress.player!, credits: 15000, ledger: undefined } }, time);
    await expect(repo.restore(2, id, rollback)).rejects.toThrow("Wallet changes");
    await expect(repo.importProfile(2, doc)).rejects.toThrow("already exists");
    await expect(repo.restore(1, id, doc)).rejects.toBeInstanceOf(SaveConflictError);
  });

  it("replays historical purchase without granting money or removing archived content", async () => {
    const f = memory(), repo = f.repo();
    await repo.importProfile(0, doc);
    const before = f.data.get(PROFILE_STORAGE_KEY);
    const replay = await repo.transact(0, id, purchase, time);
    expect(replay.replayed).toBe(true);
    expect(replay.receipt).toEqual(payment.receipt);
    await expect(repo.transact(1, id, { ...purchase, id: "new-purchase" }, time)).rejects.toThrow("unavailable");
    await expect(repo.transact(1, id, { id: "legacy-sale", kind: "vehicleSale", reference: archivedCar.id, amount: 1000 }, time)).rejects.toThrow("Archived vehicle");
    await expect(repo.transact(1, id, { id: "service", kind: "service", reference: archivedCar.id, amount: 20 },
      time, p => ({ ...p, vehicles: [], activeVehicleId: null, builds: [], tuningPresets: [] }))).rejects.toThrow("Archived vehicle");
    expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(before);
  });

  it("imports an old profile in a fresh browser and isolates its archive during switching", async () => {
    const f = memory(), repo = f.repo(), runtime = createGameRuntime(console.error, "retain", productionCatalog);
    const session = createProfileSession(runtime, repo, () => new Date("2026-12-14T00:00:00Z"), { guest: true });
    await session.initialize();
    await session.restore(doc);
    expect(runtime.getSnapshot().selectedVehicleId).toBeNull();
    expect(runtime.getProgress().player).toEqual(doc.progress.player);
    expect((await repo.get(id))?.current).toEqual(doc);
    expect(() => runtime.updateGarage(emptyProgression())).toThrow("archived vehicle");
    await session.create(otherId, "Other Driver");
    expect(runtime.getProgress().player?.progression?.vehicles).toEqual([]);
    await session.select(id);
    expect(runtime.getProgress().player).toEqual(doc.progress.player);
    expect(runtime.getSetupOrNull()).toBeNull();
    expect((await repo.get(id))?.current).toEqual(doc);
  });
});


it("VC08 explicitly closes a blocked historical cup exactly once through the persisted profile session", async () => {
  const f = memory(), repo = f.repo();
  const field = Array.from({ length: 7 }, (_, i) => ({ vehicle: model, seed: i + 1, difficulty: 1 as const }));
  const p = parseProgression({ ...progression, bracket: { version: 1, id: "pending-cup", cup: "open",
    owner: archivedCar.id, lock: buildLock(archivedCar), round: 1, field,
    opponents: [field[0], field[2], field[3]] } });
  const saved = change(p);
  const runtime = createGameRuntime(console.error, "retain", productionCatalog);
  const session = createProfileSession(runtime, repo, () => time, { guest: true, availability: productionCatalog });
  await session.initialize();
  await session.restore(saved);
  expect(runtime.getSnapshot().player?.progression?.bracket?.id).toBe("pending-cup");
  await session.archiveUnavailableCup("pending-cup");
  const record = (await repo.get(id))!;
  expect(record.backup).toEqual(saved);
  expect(record.current.progress.player?.credits).toBe(saved.progress.player?.credits);
  expect(record.current.progress.player?.ledger).toEqual(saved.progress.player?.ledger);
  expect(record.current.progress.player?.progression?.vehicles).toEqual(p.vehicles);
  expect(record.current.progress.player?.progression?.bracket).toBeUndefined();
  expect(record.current.progress.player?.progression?.cupHistory?.[0]).toEqual({ id: "pending-cup", cup: "open", wins: 1 });
  const raw = f.data.get(PROFILE_STORAGE_KEY);
  await expect(session.archiveUnavailableCup("pending-cup")).rejects.toThrow("no longer matches");
  expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(raw);
});


it("VC08 never debits a failed cup entry when no released vehicle qualifies", async () => {
  const f = memory(), repo = f.repo();
  await repo.importProfile(0, doc);
  const before = await repo.read(), raw = f.data.get(PROFILE_STORAGE_KEY);
  const cup = cupById("open");
  await expect(repo.transact(before.revision, id,
    { id: "blocked-entry", reference: cup.id, kind: "service", amount: cup.fee },
    time, p => enterCup(p, cup, "blocked-entry", 42, productionCatalog))).rejects.toThrow("unavailable");
  expect(await repo.read()).toEqual(before);
  expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(raw);
});

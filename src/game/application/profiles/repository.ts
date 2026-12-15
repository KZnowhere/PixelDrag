import { claimPersistedRace, verifyRaceWallet } from "../../domain/economy/settlement";
import { hasSettledRace } from "../../domain/economy/pendingRace";
import type { RaceRecord } from "../../domain/progression";
import { playableCatalog } from "../../domain/vehicles/availability";
import { assertLegacyOwnershipPreserved, projectVehicleOwnership, type OwnershipWriteMode } from "../../domain/vehicles/legacyOwnership";
import { migrateVehicleSave } from "../save/vehicleMigration";
import { parseProgression, type PlayerProgression } from "../../domain/progression";
import { assertCupEdit, cupById } from "../../domain/cup";
import { catalogParts, stock, partCategory, toggle } from "../../domain/store";
import { wheelSlot } from "../../domain/parts/wheels";
import { kairoBuilds, planKairoBuild } from "../../domain/vehicles/kairoBuilds";
export type GarageChange = (garage: PlayerProgression) => PlayerProgression;
const inventoryRows = (p: PlayerProgression) => JSON.stringify([...p.parts].sort((a,b)=>a.id.localeCompare(b.id))
  .map(row=>[row.id,row.partId,row.quantity]));
function assertInventoryPreserved(before: PlayerProgression, after: PlayerProgression, allowArchiveAdditions = false) {
  const ids = new Set(before.parts.map(p=>p.id));
  const next = allowArchiveAdditions ? {...after,parts:after.parts.filter(p=>ids.has(p.id))} : after;
  if (inventoryRows(before) !== inventoryRows(next)) throw Error("Inventory changes require a transaction");
}
import {
  parseTransactionRequest,
  planTransaction,
  sameWallet,
  type TransactionRequest,
  type TransactionReceipt,
} from "../../domain/economy/ledger";
import { object, parseSave, makeSave, SAVE_VERSION, type SaveDocument } from "../save/schema";
import { SaveConflictError } from "../save/storage";
import { createPlayerProfile } from "../../domain/player";

/** Repository envelope version is independent from the existing v2 save payload. */
export const PROFILE_REPOSITORY_VERSION = 1;
export interface ProfileRecord {
  readonly id: string;
  readonly current: SaveDocument;
  readonly backup: SaveDocument | null;
}
export interface ProfileSnapshot {
  readonly version: typeof PROFILE_REPOSITORY_VERSION;
  readonly revision: number;
  readonly profiles: readonly ProfileRecord[];
  readonly legacyMigrated?: true;
  readonly guest?: Readonly<{ current: SaveDocument; backup: SaveDocument | null }>;
}
/** Implementations must compare revision and replace the WHOLE document atomically.
 * null denotes a genuinely absent document; read/parse errors must reject instead.
 * Browser persistence and cross-tab coordination are F11, not this contract. */
export interface ProfileStore {
  read(): Promise<unknown>;
  commit(expectedRevision: number, next: ProfileSnapshot): Promise<void>;
}
export interface TransactionCommit {
  readonly snapshot: ProfileSnapshot;
  readonly receipt: TransactionReceipt;
  readonly replayed: boolean;
}
export interface RaceClaimCommit {
  readonly snapshot: ProfileSnapshot;
  readonly record: RaceRecord;
  readonly replayed: boolean;
}
export interface ProfileRepository {
  claimRace(expectedRevision: number, id: string, raceId: string, now?: Date): Promise<RaceClaimCommit>;
  read(): Promise<ProfileSnapshot>;
  get(id: string): Promise<ProfileRecord | null>;
  create(expectedRevision: number, document: SaveDocument): Promise<ProfileSnapshot>;
  importProfile(expectedRevision: number, document: SaveDocument): Promise<ProfileSnapshot>;
  restore(expectedRevision: number, id: string, document: SaveDocument): Promise<ProfileSnapshot>;
  save(expectedRevision: number, id: string, document: SaveDocument): Promise<ProfileSnapshot>;
  settle(expectedRevision: number, id: string, document: SaveDocument): Promise<ProfileSnapshot>;
  saveGuest(expectedRevision: number, document: SaveDocument): Promise<ProfileSnapshot>;
  transact(
    expectedRevision: number,
    id: string,
    request: TransactionRequest,
    now?: Date,
    change?: GarageChange,
  ): Promise<TransactionCommit>;
}
export const emptyProfiles: ProfileSnapshot = Object.freeze({
  version: PROFILE_REPOSITORY_VERSION,
  revision: 0,
  profiles: Object.freeze([]),
});
function canonicalId(id: unknown): string {
  if (typeof id !== "string") throw new RangeError("Invalid profile ID");
  return createPlayerProfile(id, "Profile").id;
}
function revision(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw new RangeError("Invalid repository revision");
  return value;
}
function profileSave(value: unknown): SaveDocument {
  if (object(value).version !== SAVE_VERSION) throw new Error("Legacy profile save requires migration");
  const save = migrateVehicleSave(value).document;
  if (!save.progress.player) throw new Error("Profile save requires player identity");
  return save;
}
function record(value: unknown): ProfileRecord {
  const raw = object(value),
    id = canonicalId(raw.id),
    current = profileSave(raw.current);
  const backup = raw.backup === null ? null : profileSave(raw.backup);
  if (current.progress.player!.id !== id || (backup && backup.progress.player!.id !== id))
    throw new Error("Profile identity mismatch");
  return Object.freeze({ id, current, backup });
}
export function parseProfileSnapshot(value: unknown): ProfileSnapshot {
  if (value === null) return emptyProfiles;
  const raw = object(value);
  if (raw.version !== PROFILE_REPOSITORY_VERSION) throw new Error("Unsupported profile repository version");
  const rev = revision(raw.revision);
  if (rev === 0 || !Array.isArray(raw.profiles)) throw new Error("Invalid stored repository");
  const profiles = Array.from(raw.profiles, record);
  if (new Set(profiles.map((p) => p.id)).size !== profiles.length)
    throw new Error("Duplicate profile identity");
  if (raw.legacyMigrated !== undefined && raw.legacyMigrated !== true)
    throw new Error("Invalid migration marker");
  const guest = raw.guest === undefined ? undefined : object(raw.guest);
  const guestRecord = guest
    ? Object.freeze({
        current: parseSave(guest.current),
        backup: guest.backup === null ? null : parseSave(guest.backup),
      })
    : undefined;
  if (guestRecord && (guestRecord.current.progress.player || guestRecord.backup?.progress.player))
    throw new Error("Guest identity mismatch");
  return Object.freeze({
    version: PROFILE_REPOSITORY_VERSION,
    revision: rev,
    profiles: Object.freeze(profiles),
    ...(guestRecord ? { guest: guestRecord } : {}),
    ...(raw.legacyMigrated === true ? { legacyMigrated: true as const } : {}),
  });
}
/** Storage-independent repository. Revision checks are optimistic; the provider
 * must also compare at commit to prevent a race between reading and writing. */
export function createProfileRepository(store: ProfileStore, availability = playableCatalog): ProfileRepository {
  const read = async () => parseProfileSnapshot(await store.read());
  async function change(
    expectedRevision: number,
    document: SaveDocument,
    id?: string,
    race = false,
    mode: OwnershipWriteMode = "normal",
  ): Promise<ProfileSnapshot> {
    revision(expectedRevision);
    const save = profileSave(document);
    const playerId = save.progress.player!.id;
    const target = id === undefined ? playerId : canonicalId(id);
    if (target !== playerId) throw new Error("Profile identity mismatch");
    const before = await read();
    if (before.revision !== expectedRevision) throw new SaveConflictError();
    const existing = before.profiles.find((p) => p.id === target);
    if (id === undefined && existing) throw new Error("Profile already exists");
    if (id !== undefined && !existing) throw new Error("Profile not found");
    if (existing) {
      const prior = existing.current.progress.player!, incoming = save.progress.player!;
      if (prior.pendingRace || incoming.pendingRace) {
        if (prior.pendingRace && JSON.stringify(prior.pendingRace) !== JSON.stringify(incoming.pendingRace))
          throw new Error("Claim pending race reward first");
        if (!prior.pendingRace && incoming.pendingRace &&
            (mode !== "normal" || race || !availability.has(incoming.pendingRace.pass.vehicleId) ||
              projectVehicleOwnership(prior.progression,availability).blockedEvent || hasSettledRace(prior, incoming.pendingRace.pass.id)))
          throw new Error("Cannot restore a settled or historical pending race");
        if (!sameWallet(prior,incoming) || (prior.pendingRace && (
            prior.xp !== incoming.xp || prior.level !== incoming.level ||
            JSON.stringify(prior.stats) !== JSON.stringify(incoming.stats) ||
            JSON.stringify(prior.progression) !== JSON.stringify(incoming.progression))))
          throw new Error("Claim pending race reward before changing progression");
      }
    }
    if (existing && race) verifyRaceWallet(existing.current.progress.player!, save.progress.player!, availability);
    else if (existing && !sameWallet(existing.current.progress.player!, save.progress.player!))
      throw new Error("Wallet changes require a transaction; backup cannot roll back the wallet");
    assertLegacyOwnershipPreserved(existing?.current.progress.player?.progression,
      parseProgression(save.progress.player!.progression), availability, mode);
    if (existing) {
      const prior = parseProgression(existing.current.progress.player!.progression);
      const next = parseProgression(save.progress.player!.progression);
      const archiveRecovery = mode === "recovery" && projectVehicleOwnership(next, availability).archived.some(car =>
        !prior.vehicles.some(old => old.id === car.id));
      assertInventoryPreserved(prior, next, archiveRecovery);
      if (!race) assertCupEdit(prior, next, archiveRecovery ? "archiveRecovery" : mode === "recovery" ? "recovery" : "edit");
    }
    if (existing && JSON.stringify(existing.current) === JSON.stringify(save)) return before;
    if (before.revision === Number.MAX_SAFE_INTEGER) throw new RangeError("Repository revision exhausted");
    const nextRecord = Object.freeze({ id: target, current: save, backup: existing?.current ?? null });
    const profiles = existing
      ? before.profiles.map((p) => (p.id === target ? nextRecord : p))
      : [...before.profiles, nextRecord];
    const next = Object.freeze({
      ...before,
      revision: before.revision + 1,
      profiles: Object.freeze(profiles),
    });
    await store.commit(before.revision, next);
    return next;
  }
  async function claimRace(expectedRevision: number, id: string, raceId: string, now = new Date()): Promise<RaceClaimCommit> {
    revision(expectedRevision);
    const target = canonicalId(id), before = await read();
    const existing = before.profiles.find(p => p.id === target);
    if (!existing) throw new Error("Profile not found");
    const player = existing.current.progress.player!;
    const pending = player.pendingRace;
    const prior = player.progression?.raceHistory.find(r => r.id === raceId);
    // An identical retry after a committed claim is read-only (including zero-credit results).
    if (prior && pending?.pass.id !== raceId) return Object.freeze({snapshot:before,record:prior,replayed:true});
    if (before.revision !== expectedRevision) throw new SaveConflictError();
    if (!pending || pending.playerId !== target || pending.pass.id !== raceId) throw new Error("Pending race not found");
    if (hasSettledRace(player,raceId)) throw new Error("Race already settled");
    if (before.revision >= Number.MAX_SAFE_INTEGER) throw new RangeError("Repository revision exhausted");
    const paid = claimPersistedRace(player, availability);
    const result = paid.progression?.raceHistory.find(r => r.id === raceId);
    if (!result) throw new Error("Missing settled race record");
    assertLegacyOwnershipPreserved(player.progression,parseProgression(paid.progression),availability);
    const current = makeSave({...existing.current.progress,player:paid},now);
    const row = Object.freeze({id:target,current,backup:existing.current});
    const next = Object.freeze({...before,revision:before.revision+1,
      profiles:Object.freeze(before.profiles.map(p=>p.id===target?row:p))});
    // One compare-and-replace: history, wallet, XP, event state and pending removal.
    await store.commit(before.revision,next);
    return Object.freeze({snapshot:next,record:result,replayed:false});
  }
  async function transact(
    expectedRevision: number,
    id: string,
    request: TransactionRequest,
    now = new Date(),
    change?: GarageChange,
  ): Promise<TransactionCommit> {
    revision(expectedRevision);
    const target = canonicalId(id),
      before = await read(),
      existing = before.profiles.find((p) => p.id === target);
    if (!existing) throw new Error("Profile not found");
    const player = existing.current.progress.player!;
    const command = parseTransactionRequest(request);
    if (before.revision !== expectedRevision && !player.ledger?.entries.some((e) => e.id === command.id))
      throw new SaveConflictError();
    const plan = planTransaction(player.credits, player.ledger, command, now.toISOString());
    // A confirmed identical retry is read-only, even if its expected revision is now stale.
    if (plan.replayed) return Object.freeze({ snapshot: before, receipt: plan.receipt, replayed: true });
    if (before.revision !== expectedRevision) throw new SaveConflictError();
    if (player.pendingRace) throw new Error("Claim pending race reward first");
    if (before.revision >= Number.MAX_SAFE_INTEGER) throw new RangeError("Repository revision exhausted");
    // Existing ledger retries above remain readable. No new purchase may target hidden content.
    if (!availability.fixtures && command.kind === "vehiclePurchase") availability.require(command.reference);
    if (!availability.fixtures && (command.kind === "vehicleSale" || command.kind === "service") &&
        projectVehicleOwnership(player.progression, availability).archived.some(car =>
          car.id === command.reference || car.configuration.vehicleId === command.reference))
      throw new Error("Archived vehicle is read-only");
    const priorGarage = parseProgression(player.progression);
    let progression: PlayerProgression | undefined;
    if (command.kind === "partPurchase" || command.kind === "partSale") {
      const part = catalogParts.find(t => t.id === command.reference);
      if (!part || command.amount !== (command.kind === "partPurchase" ? part.price : Math.floor(part.price / 2)))
        throw Error("Invalid part price or reference");
      if (priorGarage.bracket && (partCategory(part) !== "cosmetic" || projectVehicleOwnership(priorGarage, availability).blockedEvent)) throw Error("Cup build is locked");
      const expected = parseProgression(stock(priorGarage, part, command.kind === "partPurchase" ? 1 : -1));
      progression = expected;
      if (change) {
        const candidate = parseProgression(change(priorGarage));
        if (JSON.stringify(candidate) !== JSON.stringify(expected)) {
          // Preserve the original atomic buy-and-fit contract. Only the canonical
          // stock delta and one valid installation of that same item are permitted.
          const car = expected.vehicles.find(v => v.id === candidate.activeVehicleId);
          if (command.kind !== "partPurchase" || !car || part.slot === wheelSlot || car.installed?.includes(part.id) ||
              JSON.stringify(parseProgression(toggle(expected, car, part, availability))) !== JSON.stringify(candidate))
            throw Error("Part transaction inventory mismatch");
        }
        progression = candidate;
      }
    } else {
      progression = change ? parseProgression(change(priorGarage)) : undefined;
      if (progression && inventoryRows(priorGarage) !== inventoryRows(progression)) {
        // Existing bundled Kairo service is allowed to purchase missing parts only
        // for a canonical recipe, with the original price and complete garage result.
        const candidate = progression;
        const validRecipe = command.kind === "service" && !priorGarage.bracket && kairoBuilds.some(recipe => {
          try {
            const plan = planKairoBuild(priorGarage, command.reference, recipe);
            return plan.cost === command.amount && JSON.stringify(plan.next) === JSON.stringify(candidate);
          } catch { return false; }
        });
        if (!validRecipe) throw Error("Inventory changes require a valid parts transaction");
      }
    }
    if (progression) {
      assertLegacyOwnershipPreserved(player.progression, progression, availability);
      const entry = !priorGarage.bracket && progression.bracket;
      if (entry && (command.kind !== "service" || command.id !== entry.id ||
          command.reference !== entry.cup || command.amount !== cupById(entry.cup).fee || entry.round !== 0))
        throw Error("Invalid cup entry transaction");
      assertCupEdit(priorGarage, progression, entry ? "entry" : "edit");
      if (priorGarage.bracket && !progression.bracket) throw Error("Cup forfeit is not a wallet transaction");
    }
    const current = makeSave(
      {
        ...existing.current.progress,
        player: {
          ...player,
          ...(progression ? { progression } : {}),
          credits: plan.balance,
          ledger: plan.ledger,
        },
      },
      now,
    );
    const row = Object.freeze({ id: target, current, backup: existing.current });
    const next = Object.freeze({
      ...before,
      revision: before.revision + 1,
      profiles: Object.freeze(before.profiles.map((p) => (p.id === target ? row : p))),
    });
    await store.commit(before.revision, next);
    return Object.freeze({ snapshot: next, receipt: plan.receipt, replayed: false });
  }
  async function saveGuest(expectedRevision: number, document: SaveDocument): Promise<ProfileSnapshot> {
    revision(expectedRevision);
    const current = parseSave(document);
    if (current.progress.player) throw new Error("Guest identity mismatch");
    const before = await read();
    if (before.revision !== expectedRevision) throw new SaveConflictError();
    if (before.guest && JSON.stringify(before.guest.current) === JSON.stringify(current)) return before;
    if (before.revision >= Number.MAX_SAFE_INTEGER) throw new RangeError("Repository revision exhausted");
    const next = Object.freeze({
      ...before,
      revision: before.revision + 1,
      guest: Object.freeze({ current, backup: before.guest?.current ?? null }),
    });
    await store.commit(before.revision, next);
    return next;
  }
  return Object.freeze({
    read,
    claimRace,
    transact,
    saveGuest,
    get: async (id: string) => {
      const target = canonicalId(id);
      return (await read()).profiles.find((p) => p.id === target) ?? null;
    },
    create: (expectedRevision: number, document: SaveDocument) => change(expectedRevision, document),
    importProfile: (expectedRevision: number, document: SaveDocument) =>
      change(expectedRevision, document, undefined, false, "recovery"),
    restore: (expectedRevision: number, id: string, document: SaveDocument) =>
      change(expectedRevision, document, id, false, "recovery"),
    settle: (revision: number, id: string, document: SaveDocument) => change(revision, document, id, true),
    save: (expectedRevision: number, id: string, document: SaveDocument) =>
      change(expectedRevision, document, id),
  });
}

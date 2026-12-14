import type { GarageChange } from "./repository";
import { closeUnavailableCup } from "../../domain/competitionArchive";
import type { CatalogAvailability } from "../../domain/vehicles/availability";
import type { TransactionRequest } from "../../domain/economy/ledger";
import type { GameRuntime } from "../runtime";
import { createPlayerProfile } from "../../domain/player";
import { defaultBindings } from "../input/bindings";
import { defaultSettings } from "../settings";
import { makeSave, parseSave, type SaveDocument } from "../save/schema";
import { SaveConflictError } from "../save/storage";
import { initialSaveStatus, type SaveStatus } from "../save/manager";
import { emptyProfiles, type ProfileRepository, type ProfileSnapshot } from "./repository";

const fingerprint = (value: unknown) => JSON.stringify(value);
export interface ProfileSessionState {
  readonly snapshot: ProfileSnapshot;
  readonly activeId: string | null;
  readonly busy: boolean;
  readonly error: string | null;
}
/** One active identity per runtime/tab. All operations are serialized, and the
 * outgoing identity is flushed before switching. The repo owns persisted data. */
export function createProfileSession(
  runtime: GameRuntime,
  repo: ProfileRepository,
  now: () => Date = () => new Date(),
  options: { guest?: boolean; preferredId?: () => string | null; selectSingle?: boolean; availability?: CatalogAvailability } = {},
) {
  let snapshot = emptyProfiles,
    activeId: string | null = null,
    baseline = "",
    known = false,
    conflict = false,
    applying = false;
  let initializing: Promise<void> | undefined,
    queue = Promise.resolve(),
    busy = false,
    connected = false;
  let status = initialSaveStatus;
  let view: ProfileSessionState = Object.freeze({ snapshot, activeId, busy: true, error: null });
  const listeners = new Set<() => void>();
  const current = () =>
    activeId ? snapshot.profiles.find((p) => p.id === activeId) : options.guest ? snapshot.guest : undefined;
  const dirty = () =>
    (activeId !== null || options.guest === true) && fingerprint(runtime.getProgress()) !== baseline;
  const update = (phase: SaveStatus["phase"], error: string | null = null) => {
    status = Object.freeze({
      phase,
      error,
      dirty: dirty(),
      lastSavedAt: current()?.current.savedAt ?? null,
      hasBackup: !!current()?.backup,
      canSave: known && !conflict && (activeId !== null || options.guest === true),
      canRestore: known && !conflict && (activeId !== null || options.guest === true),
    });
    view = Object.freeze({ snapshot, activeId, busy, error });
    for (const fn of [...listeners]) fn();
  };
  const apply = (doc: SaveDocument | null) => {
    applying = true;
    try {
      runtime.pause();
      runtime.input.clear();
      runtime.restoreProgress(
        doc?.progress ?? { player: null, bindings: defaultBindings, settings: defaultSettings },
      );
      activeId = doc?.progress.player?.id ?? null;
      baseline = fingerprint(runtime.getProgress());
    } finally {
      applying = false;
    }
  };
  const initialize = () =>
    (initializing ??= (async () => {
      try {
        snapshot = await repo.read();
        known = true;
        const preferred = options.preferredId?.();
        const selected =
          snapshot.profiles.find((p) => p.id === preferred) ??
          (options.selectSingle && snapshot.profiles.length === 1 ? snapshot.profiles[0] : undefined);
        apply(selected?.current ?? (options.guest ? (snapshot.guest?.current ?? null) : null));
        busy = false;
        update("ready");
      } catch (e) {
        busy = false;
        update("error", e instanceof Error ? e.message : String(e));
      }
    })());
  const requireReady = () => {
    if (!known || conflict) throw new Error("Profile storage blocked; export changes and reload.");
  };
  const flush = async () => {
    requireReady();
    if ((!activeId && !options.guest) || !dirty()) return;
    const doc = makeSave(runtime.getProgress(), now());
    if ((doc.progress.player?.id ?? null) !== activeId) throw new Error("Active profile identity mismatch");
    const prior = current()?.current.progress.player;
    const earned =
      prior &&
      doc.progress.player &&
      doc.progress.player.stats.racesCompleted > prior.stats.racesCompleted &&
      doc.progress.player.credits > prior.credits;
    snapshot = activeId
      ? earned
        ? await repo.settle(snapshot.revision, activeId, doc)
        : await repo.save(snapshot.revision, activeId, doc)
      : await repo.saveGuest(snapshot.revision, doc);
    baseline = fingerprint(doc.progress);
  };
  const run = <T>(phase: "saving" | "restoring", op: () => Promise<T>) => {
    const result = queue.then(async () => {
      await initialize();
      busy = true;
      update(phase);
      try {
        requireReady();
        const result = await op();
        busy = false;
        update("ready");
        if (dirty() && connected) void save().catch(() => {});
        return result;
      } catch (e) {
        if (e instanceof SaveConflictError) conflict = true;
        busy = false;
        update("error", e instanceof Error ? e.message : String(e));
        throw e;
      }
    });
    queue = result.then(
      () => {},
      () => {},
    );
    return result;
  };
  const save = () => run("saving", flush);
  const select = (id: string) =>
    run("restoring", async () => {
      if (id === activeId) return;
      if (!snapshot.profiles.some((p) => p.id === id)) throw new Error("Profile not found");
      await flush();
      if (dirty()) throw new Error("Outgoing profile changed during save; retry switching");
      if ((await repo.read()).revision !== snapshot.revision) throw new SaveConflictError();
      if (dirty()) throw new Error("Outgoing profile changed during switch; retry");
      apply(snapshot.profiles.find((p) => p.id === id)!.current);
    });
  const create = (id: string, name: string) =>
    run("restoring", async () => {
      const player = createPlayerProfile(id, name);
      await flush();
      if (dirty()) throw new Error("Outgoing profile changed during save; retry creating");
      const preferences =
        options.guest && !activeId
          ? runtime.getProgress()
          : { bindings: defaultBindings, settings: defaultSettings };
      const doc = makeSave({ player, bindings: preferences.bindings, settings: preferences.settings }, now());
      snapshot = await repo.create(snapshot.revision, doc);
      if (dirty())
        throw new Error("New profile saved; outgoing profile changed. Save and select the new profile.");
      apply(doc);
    });
  const restore = (value: unknown) => {
    const doc = parseSave(value);
    return run("restoring", async () => {
      const importedId = doc.progress.player?.id ?? null;
      if (runtime.getSnapshot().player?.pendingRace) throw new Error("Claim pending race reward before restoring");
      if (!activeId && options.guest && importedId) {
        if (snapshot.profiles.some((p) => p.id === importedId))
          throw new Error("Profile already exists; select it before restoring");
        await flush();
        if (dirty()) throw new Error("Guest settings changed during save; retry import");
        // Preserve the source timestamp and payload on an explicit new-identity import.
        const imported = doc;
        snapshot = await repo.importProfile(snapshot.revision, imported);
        if (dirty())
          throw new Error("Profile imported; guest settings changed. Save and select the imported profile.");
        apply(imported);
        return;
      }
      if ((!activeId && !options.guest) || importedId !== activeId)
        throw new Error("Backup belongs to another profile");
      const next = makeSave(doc.progress, now());
      snapshot = activeId
        ? await repo.restore(snapshot.revision, activeId, next)
        : await repo.saveGuest(snapshot.revision, next);
      apply(next);
    });
  };
  const claimRace = (raceId: string) => {
    const target = activeId;
    return run("restoring", async () => {
      if (!target || target !== activeId) throw new Error("Active profile changed");
      await flush(); // persist the pending record before any payment
      if (dirty()) throw new Error("Profile changed during save; retry claim");
      const revision = snapshot.revision;
      const result = await repo.claimRace(revision,target,raceId,now());
      if (result.replayed && result.snapshot.revision !== revision) throw new SaveConflictError();
      snapshot = result.snapshot;
      const committed = current()!.current;
      applying = true;
      try {
        if (runtime.getSnapshot().player?.pendingRace?.pass.id === raceId)
          runtime.applyClaimedRace(target,raceId,committed.progress.player!);
        baseline = fingerprint(committed.progress);
      } finally { applying = false; }
      return result.record;
    });
  };
  const transact = (request: TransactionRequest, change?: GarageChange) => {
    const target = activeId;
    // Capture request before queuing so a later selection or caller mutation cannot redirect it.
    const command = Object.freeze({ ...request });
    return run("restoring", async () => {
      if (!target || target !== activeId) throw new Error("Active profile changed");
      await flush();
      if (dirty()) throw new Error("Profile changed during save; retry transaction");
      const revision = snapshot.revision;
      const result = await repo.transact(revision, target, command, now(), change);
      // Repository retries can return the latest document, but an active session must
      // not adopt its revision while retaining stale name/settings/progression fields.
      if (result.replayed && result.snapshot.revision !== revision) throw new SaveConflictError();
      snapshot = result.snapshot;
      const committed = current()!.current;
      const player = committed.progress.player!;
      applying = true;
      try {
        runtime.applyCommittedWallet(
          target,
          player.credits,
          player.ledger!,
          change || command.kind === "partPurchase" || command.kind === "partSale" ? player.progression : undefined,
        );
        baseline = fingerprint(committed.progress);
      } finally {
        applying = false;
      }
      return result.receipt;
    });
  };
  const archiveUnavailableCup = (expectedId: string) => {
    const target = activeId;
    return run("restoring", async () => {
      if (!target || target !== activeId) throw new Error("Active profile changed");
      await flush();
      if (dirty()) throw new Error("Profile changed during save; retry");
      const doc = current()!.current;
      const player = doc.progress.player!;
      if (!player.progression) throw new Error("No saved event");
      const progression = closeUnavailableCup(player.progression, expectedId, options.availability);
      const next = makeSave({ ...doc.progress, player: { ...player, progression } }, now());
      snapshot = await repo.save(snapshot.revision, target, next);
      apply(next);
    });
  };
  const changed = () => {
    if (!known || applying || (!activeId && !options.guest)) return;
    if (dirty() && !busy && status.canSave && status.phase !== "error") void save().catch(() => {});
  };
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  };
  return {
    initialize,
    save,
    select,
    create,
    restore,
    transact,
    claimRace,
    archiveUnavailableCup,
    restoreBackup: () => {
      const backup = current()?.backup;
      return backup ? restore(backup) : Promise.reject(new Error("No profile backup"));
    },
    exportCurrent: () => makeSave(runtime.getProgress(), now()),
    getSnapshot: () => status,
    getProfileSnapshot: () => view,
    subscribe,
    connect: () => {
      connected = true;
      let bindings = runtime.input.getSnapshot().bindings;
      const a = runtime.on("stateChanged", ({ previous, current }) => {
        if (previous.player !== current.player || previous.settings !== current.settings) changed();
      });
      const b = runtime.input.subscribe(() => {
        const next = runtime.input.getSnapshot().bindings;
        if (next !== bindings) {
          bindings = next;
          changed();
        }
      });
      return () => {
        connected = false;
        a();
        b();
      };
    },
  };
}
export type ProfileSession = ReturnType<typeof createProfileSession>;

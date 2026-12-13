import type { GameRuntime } from "../runtime";
import { makeSave, parseSave, SAVE_VERSION, type SaveDocument, type SavedProgress } from "./schema";
import { SaveConflictError, type SaveStorage } from "./storage";

export interface SaveStatus {
  readonly phase: "loading" | "ready" | "saving" | "restoring" | "error";
  readonly dirty: boolean;
  readonly lastSavedAt: string | null;
  readonly hasBackup: boolean;
  readonly canSave: boolean;
  readonly canRestore: boolean;
  readonly error: string | null;
}
const fingerprint = (progress: SavedProgress) => JSON.stringify(progress);
const errorText = (error: unknown) => error instanceof Error ? error.message : "Save operation failed";
export const initialSaveStatus: SaveStatus = Object.freeze({
  phase: "loading", dirty: false, lastSavedAt: null, hasBackup: false, canSave: false, canRestore: false, error: null,
});

/** Single writer per runtime; storage revision checks arbitrate other browser tabs. */
export function createSaveManager(runtime: GameRuntime, storage: SaveStorage, now: () => Date = () => new Date()) {
  const listeners = new Set<() => void>();
  let status = initialSaveStatus;
  let revision = 0;
  let current: SaveDocument | null = null;
  let backup: SaveDocument | null = null;
  let baseline = fingerprint(runtime.getProgress());
  let needsMigration = false;
  let known = false, corrupt = false, conflict = false, applying = false, initialized = false;
  let initialization: Promise<void> | undefined;
  let queue: Promise<void> = Promise.resolve();

  const update = (phase: SaveStatus["phase"], error: string | null = null) => {
    status = Object.freeze({
      phase, error, dirty: fingerprint(runtime.getProgress()) !== baseline,
      lastSavedAt: current?.savedAt ?? null, hasBackup: backup !== null,
      canSave: known && !corrupt && !conflict, canRestore: known && !conflict,
    });
    for (const listener of [...listeners]) listener();
  };
  const apply = (document: SaveDocument) => {
    applying = true;
    try { runtime.restoreProgress(document.progress); }
    finally { applying = false; }
  };
  const initialize = (): Promise<void> => initialization ??= (async () => {
    try {
      const slot = await storage.read();
      known = true;
      if (slot) {
        revision = slot.revision;
        try { backup = slot.backup == null ? null : parseSave(slot.backup); } catch { backup = null; }
        try { current = parseSave(slot.current); }
        catch (error) { corrupt = true; throw error; }
        needsMigration = (slot.current as { version?: unknown }).version !== SAVE_VERSION;
        apply(current);
      }
      baseline = fingerprint(runtime.getProgress());
      initialized = true;
      update("ready");
      if (needsMigration) void save().catch(() => {});
    } catch (error) {
      initialized = true;
      update("error", errorText(error));
    }
  })();
  const serialize = (operation: () => Promise<void>): Promise<void> => {
    const result = queue.then(operation);
    queue = result.catch(() => {});
    return result;
  };
  const failed = (error: unknown) => {
    if (error instanceof SaveConflictError) conflict = true;
    update("error", errorText(error));
  };
  const write = async (next: SaveDocument) => {
    const previous = current ?? backup;
    const slot = await storage.commit(revision, next, previous);
    revision = slot.revision;
    backup = previous;
    current = next;
    corrupt = false;
    needsMigration = false;
    baseline = fingerprint(next.progress);
  };
  const save = (): Promise<void> => serialize(async () => {
    await initialize();
    if (!known || corrupt || conflict) throw new Error("Saving is blocked. Export your data or recover a valid backup.");
    const progress = runtime.getProgress();
    if (current && !needsMigration && fingerprint(progress) === baseline) {
      update("ready");
      return;
    }
    update("saving");
    try { await write(makeSave(progress, now())); update("ready"); }
    catch (error) { failed(error); throw error; }
  });
  const restore = (document: unknown) => {
    // Reject malformed or unsupported data before touching the database or runtime.
    const parsed = parseSave(document);
    return serialize(async () => {
      await initialize();
      if (!known || conflict) throw new Error("Restore is blocked. Reload before trying again.");
      update("restoring");
      try {
        const next = makeSave(parsed.progress, now());
        await write(next);
        apply(next);
        update("ready");
      } catch (error) { failed(error); throw error; }
    });
  };
  const changed = () => {
    if (!initialized || applying) return;
    update(status.phase, status.error);
    if (status.canSave && status.phase !== "error" && status.dirty) void save().catch(() => {});
  };
  return {
    initialize, save, restore,
    restoreBackup: () => {
      if (!backup) return Promise.reject(new Error("No valid previous save available"));
      return restore(backup);
    },
    exportCurrent: () => makeSave(runtime.getProgress(), now()),
    getSnapshot: () => status,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    connect: () => {
      let bindings = runtime.input.getSnapshot().bindings;
      const offState = runtime.on("stateChanged", ({ previous, current }) => {
        if (previous.player !== current.player || previous.settings !== current.settings) changed();
      });
      const offInput = runtime.input.subscribe(() => {
        const next = runtime.input.getSnapshot().bindings;
        if (next !== bindings) { bindings = next; changed(); }
      });
      return () => { offState(); offInput(); };
    },
  };
}
export type SaveManager = ReturnType<typeof createSaveManager>;

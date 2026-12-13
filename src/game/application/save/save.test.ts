import { describe, expect, it, vi } from "vitest";
import { createGameRuntime } from "../runtime";
import { STEP_MS } from "../clock";
import { defaultBindings } from "../input/bindings";
import { defaultSettings } from "../settings";
import { createPlayerProfile } from "../../domain/player";
import { makeSave, parseBackup, parseSave, type SaveDocument } from "./schema";
import { parseSlot, SaveConflictError, type SaveSlot, type SaveStorage } from "./storage";
import { createSaveManager } from "./manager";

const id = "123e4567-e89b-42d3-a456-426614174000";
const now = () => new Date("2026-01-01T00:00:00.000Z");
const document = (name = "Driver") => makeSave({ player: createPlayerProfile(id, name), bindings: defaultBindings, settings: defaultSettings }, now());
function memory(initial: SaveSlot | null = null) {
  let slot = initial;
  const storage: SaveStorage = {
    read: vi.fn(async () => slot),
    commit: vi.fn(async (expected: number, current: SaveDocument, backup: SaveDocument | null) => {
      if ((slot?.revision ?? 0) !== expected) throw new SaveConflictError();
      slot = { revision: expected + 1, current, backup };
      return slot;
    }),
  };
  return { storage, slot: () => slot };
}

describe("save schema", () => {
  it("round trips progress and preserves non-default progression", () => {
    const original = document("นักแข่ง");
    const progress = { ...original.progress, player: { ...original.progress.player!, level: 4, xp: 1234, credits: 5678,
      stats: { racesCompleted: 3, wins: 2, losses: 1, bestQuarterMileMs: 8400, totalDistanceM: 1206 } } };
    const saved = makeSave(progress, now());
    expect(parseBackup(JSON.stringify(saved))).toEqual(saved);
    expect(saved.progress.player?.credits).toBe(5678);
    expect(Object.isFrozen(saved.progress.player?.stats)).toBe(true);
  });
  it("migrates explicit flat v0 fixtures", () => {
    const original = document();
    expect(parseSave({ version: 0, savedAt: original.savedAt, ...original.progress })).toEqual(original);
  });
  it.each([null, {}, { version: 99 }, { version: 1, savedAt: "bad", progress: {} }])("rejects invalid save %j", value => {
    expect(() => parseSave(value)).toThrow();
  });
  it("rejects invalid player data, duplicate keys and race totals", () => {
    const saved = document();
    const player = saved.progress.player!;
    expect(() => makeSave({ ...saved.progress, player: { ...player, credits: -1 } }, now())).toThrow();
    expect(() => makeSave({ ...saved.progress, player: { ...player, stats: { ...player.stats, wins: 3 } } }, now())).toThrow();
    expect(() => makeSave({ ...saved.progress, bindings: { ...defaultBindings, throttle: "KeyS" } }, now())).toThrow();
  });
  it("rejects invalid and oversized JSON", () => {
    expect(() => parseBackup("{")).toThrow();
    expect(() => parseBackup("x".repeat(1024 * 1024 + 1))).toThrow();
  });
});

describe("save manager", () => {
  it("rewrites migrated v0 data once without changing identity", async () => {
    const saved = document();
    const db = memory({ revision: 1, current: { version: 0, savedAt: saved.savedAt, ...saved.progress }, backup: null });
    const game = createGameRuntime(), manager = createSaveManager(game, db.storage, now);
    await manager.initialize();
    await manager.save();
    expect(db.storage.commit).toHaveBeenCalledOnce();
    expect(db.slot()?.current).toEqual(saved);
    expect(game.getSnapshot().player?.id).toBe(id);
  });
  it("does not treat a corrupt null database record as empty", () => {
    expect(parseSlot(undefined)).toBeNull();
    expect(() => parseSlot(null)).toThrow();
    expect(() => parseSlot({ revision: 0 })).toThrow();
  });
  it("validates runtime restoration before changing state", () => {
    const game = createGameRuntime();
    game.createPlayer(id, "Driver");
    const before = game.getSnapshot();
    expect(() => game.restoreProgress({ player: null, bindings: {} })).toThrow();
    expect(game.getSnapshot()).toBe(before);
  });
  it("hydrates once, keeps UUID and starts simulation paused", async () => {
    const saved = document();
    const db = memory({ revision: 1, current: saved, backup: null });
    const game = createGameRuntime();
    const manager = createSaveManager(game, db.storage, now);
    await Promise.all([manager.initialize(), manager.initialize()]);
    expect(db.storage.read).toHaveBeenCalledOnce();
    expect(game.getSnapshot()).toMatchObject({ player: saved.progress.player, status: "paused", tick: 0 });
    expect(manager.getSnapshot().dirty).toBe(false);
    expect(db.storage.commit).not.toHaveBeenCalled();
  });
  it("autosaves profile and bindings but not simulation ticks or held controls", async () => {
    const db = memory();
    const game = createGameRuntime();
    const manager = createSaveManager(game, db.storage, now);
    const off = manager.connect();
    await manager.initialize();
    game.createPlayer(id, "Driver");
    await manager.save();
    game.input.setBindings({ ...defaultBindings, throttle: "ArrowUp" });
    await manager.save();
    game.start();
    game.input.keyDown("ArrowUp");
    game.advance(STEP_MS * 2);
    game.reset();
    await manager.save();
    expect(db.storage.commit).toHaveBeenCalledTimes(2);
    expect(parseSave(db.slot()?.current).progress.bindings.throttle).toBe("ArrowUp");
    expect(parseSave(db.slot()?.backup).progress.bindings.throttle).toBe("KeyW");
    off();
  });
  it("serializes edits and saves latest state without duplicate writes", async () => {
    const db = memory();
    const game = createGameRuntime();
    const manager = createSaveManager(game, db.storage, now);
    await manager.initialize();
    game.createPlayer(id, "Driver");
    const first = manager.save();
    game.renamePlayer("Latest");
    await Promise.all([first, manager.save(), manager.save()]);
    expect(parseSave(db.slot()?.current).progress.player?.name).toBe("Latest");
    expect(db.storage.commit).toHaveBeenCalledOnce();
  });
  it("restores previous save, swapping a valid current into backup", async () => {
    const db = memory({ revision: 2, current: document("New"), backup: document("Old") });
    const game = createGameRuntime(), manager = createSaveManager(game, db.storage, now);
    await manager.initialize();
    await manager.restoreBackup();
    expect(game.getSnapshot().player?.name).toBe("Old");
    expect(parseSave(db.slot()?.backup).progress.player?.name).toBe("New");
  });
  it("blocks autosave over corrupt current but allows explicit valid backup recovery", async () => {
    const db = memory({ revision: 1, current: { version: 99 }, backup: document("Recovery") });
    const game = createGameRuntime(), manager = createSaveManager(game, db.storage, now);
    const off = manager.connect();
    await manager.initialize();
    expect(manager.getSnapshot()).toMatchObject({ phase: "error", canSave: false, hasBackup: true });
    game.createPlayer(id, "Temporary");
    await expect(manager.save()).rejects.toThrow();
    expect(db.storage.commit).not.toHaveBeenCalled();
    await manager.restoreBackup();
    expect(game.getSnapshot().player?.name).toBe("Recovery");
    expect(manager.getSnapshot().canSave).toBe(true);
    off();
  });
  it("rejects stale writers and keeps unsaved local progress available for export", async () => {
    const db = memory();
    const a = createGameRuntime(), b = createGameRuntime();
    const ma = createSaveManager(a, db.storage, now), mb = createSaveManager(b, db.storage, now);
    await Promise.all([ma.initialize(), mb.initialize()]);
    a.createPlayer(id, "First");
    b.createPlayer(id, "Second");
    await ma.save();
    await expect(mb.save()).rejects.toBeInstanceOf(SaveConflictError);
    expect(parseSave(db.slot()?.current).progress.player?.name).toBe("First");
    expect(mb.exportCurrent().progress.player?.name).toBe("Second");
    expect(mb.getSnapshot()).toMatchObject({ canSave: false, canRestore: false, dirty: true });
  });
  it("does not mutate runtime on failed restore or invalid import", async () => {
    const db = memory();
    const game = createGameRuntime(), manager = createSaveManager(game, db.storage, now);
    await manager.initialize();
    game.createPlayer(id, "Original");
    const original = game.getSnapshot();
    expect(() => manager.restore({ version: 99 })).toThrow();
    vi.mocked(db.storage.commit).mockRejectedValueOnce(new Error("Quota exceeded"));
    await expect(manager.restore(document("Imported"))).rejects.toThrow("Quota");
    expect(game.getSnapshot()).toBe(original);
    expect(manager.getSnapshot().phase).toBe("error");
    await manager.save();
    expect(parseSave(db.slot()?.current).progress.player?.name).toBe("Original");
  });
  it("never writes when initial read fails", async () => {
    const db = memory();
    vi.mocked(db.storage.read).mockRejectedValueOnce(new Error("Storage denied"));
    const game = createGameRuntime(), manager = createSaveManager(game, db.storage, now);
    await manager.initialize();
    expect(manager.getSnapshot()).toMatchObject({ phase: "error", canSave: false, canRestore: false });
    await expect(manager.save()).rejects.toThrow();
    expect(db.storage.commit).not.toHaveBeenCalled();
  });
});

import { describe, expect, it, vi } from "vitest";
import { defaultSettings, effectiveVolume, parseSettings } from "./settings";
import { createGameRuntime } from "./runtime";
import { defaultBindings } from "./input/bindings";
import { makeSave, parseSave } from "./save/schema";
import { createSaveManager } from "./save/manager";
import type { SaveSlot, SaveStorage } from "./save/storage";

describe("settings", () => {
  it("has valid immutable defaults", () => {
    expect(parseSettings(defaultSettings)).toEqual(defaultSettings);
    expect(Object.isFrozen(parseSettings(defaultSettings))).toBe(true);
  });
  it.each([{ fpsLimit: 120 }, { language: "xx" }, { masterVolume: -1 }, { effectsVolume: NaN }, { muted: "true" }, { graphics: "ultra" }, { touchControls: "bad" }])("rejects invalid patch %j", patch => {
    expect(() => parseSettings({ ...defaultSettings, ...patch })).toThrow();
  });
  it("combines volume channels and mute", () => {
    expect(effectiveVolume(defaultSettings, "music")).toBeCloseTo(.56);
    expect(effectiveVolume(defaultSettings, "effects")).toBeCloseTo(.64);
    expect(effectiveVolume({ ...defaultSettings, muted: true }, "music")).toBe(0);
  });
  it("updates, resets, and preserves settings across simulation reset", () => {
    const game = createGameRuntime();
    const notify = vi.fn();
    game.on("stateChanged", notify);
    game.updateSettings({ language: "th", fpsLimit: 30 });
    const settings = game.getSnapshot().settings;
    game.updateSettings({ language: "th" });
    expect(notify).toHaveBeenCalledOnce();
    game.reset();
    expect(game.getSnapshot().settings).toBe(settings);
    expect(() => game.updateSettings({ masterVolume: 101 })).toThrow();
    expect(game.getSnapshot().settings).toBe(settings);
    game.input.setBindings({ ...defaultBindings, throttle: "ArrowUp" });
    game.resetSettings();
    expect(game.getSnapshot().settings).toEqual(defaultSettings);
    expect(game.input.getSnapshot().bindings.throttle).toBe("ArrowUp");
  });
  it("migrates v1 without losing profile or bindings and rejects incomplete v2", () => {
    const game = createGameRuntime();
    game.createPlayer("123e4567-e89b-42d3-a456-426614174000", "Driver");
    game.input.setBindings({ ...defaultBindings, throttle: "ArrowUp" });
    const { player, bindings } = game.getProgress();
    const savedAt = "2026-01-01T00:00:00.000Z";
    const migrated = parseSave({ version: 1, savedAt, progress: { player, bindings } });
    expect(migrated).toEqual({ version: 2, savedAt, progress: { player, bindings, settings: defaultSettings } });
    expect(() => parseSave({ version: 2, savedAt, progress: { player, bindings } })).toThrow();
  });
  it("autosaves settings and restores them into a new paused runtime", async () => {
    let slot: SaveSlot | null = null;
    const storage: SaveStorage = {
      read: async () => slot,
      commit: vi.fn(async (revision, current, backup) => {
        slot = { revision: revision + 1, current, backup };
        return slot;
      }),
    };
    const game = createGameRuntime(), manager = createSaveManager(game, storage);
    const off = manager.connect();
    await manager.initialize();
    game.updateSettings({ language: "th", fpsLimit: 30, muted: true });
    await manager.save();
    expect(storage.commit).toHaveBeenCalledOnce();
    const fresh = createGameRuntime();
    await createSaveManager(fresh, storage).initialize();
    expect(fresh.getSnapshot().settings).toEqual(game.getSnapshot().settings);
    expect(fresh.getSnapshot().status).toBe("paused");
    expect(makeSave(fresh.getProgress()).version).toBe(2);
    off();
  });
});

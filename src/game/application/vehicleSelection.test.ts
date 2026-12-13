import { describe, expect, it, vi } from "vitest";
import { createGameRuntime } from "./runtime";
import { STEP_MS } from "./clock";
import { DEFAULT_VEHICLE_ID } from "../domain/vehicles/catalog";

describe("V01 preview selection", () => {
  it("starts with the original prototype and selects registered vehicles while paused", () => {
    const game = createGameRuntime();
    expect(game.getSnapshot().selectedVehicleId).toBe(DEFAULT_VEHICLE_ID);
    const listener = vi.fn();
    game.on("stateChanged", listener);
    game.selectVehicle("prototype-fwd");
    expect(game.getSnapshot().selectedVehicleId).toBe("prototype-fwd");
    expect(listener).toHaveBeenCalledOnce();
    game.selectVehicle("prototype-fwd");
    expect(listener).toHaveBeenCalledOnce();
  });
  it("rejects unknown selection and active simulation changes atomically", () => {
    const game = createGameRuntime();
    const before = game.getSnapshot();
    expect(() => game.selectVehicle("invalid")).toThrow();
    expect(game.getSnapshot()).toBe(before);
    game.start();
    const running = game.getSnapshot();
    expect(() => game.selectVehicle("prototype-fwd")).toThrow();
    expect(game.getSnapshot()).toBe(running);
  });
  it("resets transient clock on switch, preserving profile and settings", () => {
    const game = createGameRuntime();
    game.createPlayer("123e4567-e89b-42d3-a456-426614174000", "Driver");
    game.updateSettings({ fpsLimit: 30 });
    const { player, settings } = game.getSnapshot();
    game.start(); game.advance(STEP_MS * 2); game.pause();
    game.selectVehicle("prototype-awd-diesel");
    expect(game.getSnapshot()).toMatchObject({ tick: 0, elapsedMs: 0, selectedVehicleId: "prototype-awd-diesel", status: "paused" });
    expect(game.getSnapshot().player).toBe(player);
    expect(game.getSnapshot().settings).toBe(settings);
    game.reset();
    expect(game.getSnapshot().selectedVehicleId).toBe("prototype-awd-diesel");
  });
  it("does not modify v2 save data and restore starts default preview", () => {
    const game = createGameRuntime();
    const progress = game.getProgress();
    game.selectVehicle("prototype-fwd");
    expect(game.getProgress()).toEqual(progress);
    game.restoreProgress(progress);
    expect(game.getSnapshot().selectedVehicleId).toBe(DEFAULT_VEHICLE_ID);
  });
});

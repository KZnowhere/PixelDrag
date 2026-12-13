import { describe, expect, it, vi } from "vitest";
import { FixedStepClock, MAX_STEPS, STEP_MS } from "./clock";
import { createGameRuntime } from "./runtime";

describe("I03 retained simulation clock", () => {
  it("retains long frames without unbounded work in a single advance", () => {
    const game = createGameRuntime();
    const dropped = vi.fn();
    game.on("timeDropped", dropped);
    game.start();
    const frame = game.advance(2000);
    expect(frame).toMatchObject({ steps: MAX_STEPS, droppedMs: 0, pendingSteps: 120 - MAX_STEPS });
    expect(game.getClockStatus().policy).toBe("retain");
    while (game.getClockStatus().pendingSteps) {
      const result = game.advance(0);
      expect(result.steps).toBeLessThanOrEqual(MAX_STEPS);
      expect(result.droppedMs).toBe(0);
    }
    expect(game.getSnapshot().tick).toBe(120);
    expect(game.getSnapshot().elapsedMs).toBeCloseTo(2000);
    expect(game.getClockStatus().pendingMs).toBeCloseTo(0);
    expect(dropped).not.toHaveBeenCalled();
  });

  it("produces identical actual vehicle and engine states for equivalent fixed-tick input", () => {
    const simulate = (frames: number[]) => {
      const game = createGameRuntime();
      game.start();
      game.input.keyDown("Space");
      game.input.keyDown("KeyE");
      game.advance(STEP_MS);
      game.input.keyUp("KeyE");
      game.input.keyUp("Space");
      // Wait for the initial manual shift to finish, draining all owed time.
      for (let i = 0; i < 60; i++) game.advance(STEP_MS);
      game.input.keyDown("KeyW");
      for (const frame of frames) game.advance(frame);
      while (game.getClockStatus().pendingSteps) game.advance(0);
      return game.getSnapshot();
    };
    const reference = simulate(Array(120).fill(STEP_MS));
    expect(reference.vehicle.distanceM).toBeGreaterThan(0);
    for (const frames of [Array(60).fill(1000/30), Array(288).fill(1000/144), [1500, 500], [2000]]) {
      const actual = simulate(frames);
      expect(actual.tick).toBe(reference.tick);
      expect(actual.vehicle).toEqual(reference.vehicle);
      expect(actual.powertrain).toEqual(reference.powertrain);
    }
  });

  it("explicitly reports discarded backlog at pause, never replays it on resume", () => {
    const game = createGameRuntime();
    const interrupted = vi.fn();
    game.on("clockInterrupted", interrupted);
    game.start();
    game.input.keyDown("KeyW");
    game.advance(1000);
    const pending = game.getClockStatus().pendingMs;
    game.pause();
    expect(interrupted).toHaveBeenCalledExactlyOnceWith({ reason: "pause", discardedMs: pending, tick: MAX_STEPS });
    expect(game.getClockStatus().pendingSteps).toBe(0);
    expect(game.input.getSnapshot().held.throttle).toBe(false);
    game.advance(5000);
    game.start();
    game.advance(STEP_MS);
    expect(game.getSnapshot().tick).toBe(MAX_STEPS + 1);
  });

  it("signals visibility interruption even with no debt, and clears input and old time", () => {
    const game = createGameRuntime();
    const interrupted = vi.fn();
    game.on("clockInterrupted", interrupted);
    game.start();
    game.discardFrameRemainder();
    expect(interrupted).toHaveBeenCalledExactlyOnceWith({ reason: "visibility", discardedMs: 0, tick: 0 });
    game.advance(500);
    const pending = game.getClockStatus().pendingMs;
    game.input.keyDown("KeyW");
    game.discardFrameRemainder();
    expect(interrupted).toHaveBeenLastCalledWith({ reason: "visibility", discardedMs: pending, tick: MAX_STEPS });
    expect(game.input.getSnapshot().held.throttle).toBe(false);
    expect(game.advance(0).steps).toBe(0);
    expect(game.getSnapshot().status).toBe("running");
  });

  it("resets outstanding debt on reset, vehicle selection and save restore without changing progress", () => {
    const game = createGameRuntime();
    game.createPlayer("123e4567-e89b-42d3-a456-426614174000", "Driver");
    const progress = game.getProgress();
    game.start(); game.advance(1000); game.reset();
    expect(game.getClockStatus().pendingSteps).toBe(0);
    game.selectVehicle("prototype-fwd");
    game.start(); game.advance(1000); game.restoreProgress(progress);
    expect(game.getClockStatus().pendingSteps).toBe(0);
    expect(game.getSnapshot()).toMatchObject({ status: "paused", tick: 0 });
    expect(game.getProgress()).toEqual(progress);
  });

  it("retains fractional time across ordinary frames and discards only explicitly", () => {
    const clock = new FixedStepClock("retain");
    expect(clock.advance(STEP_MS / 2, () => {}).alpha).toBeCloseTo(.5);
    expect(clock.advance(STEP_MS / 2, () => {}).steps).toBe(1);
    clock.advance(STEP_MS / 2, () => {});
    expect(clock.discard()).toBeCloseTo(STEP_MS / 2);
    expect(clock.pendingSteps).toBe(0);
    expect(clock.pendingMs).toBe(0);
  });

  it("does not clear pending time on profile or settings changes", () => {
    const game = createGameRuntime();
    game.start(); game.advance(1000);
    const before = game.getClockStatus();
    game.createPlayer("123e4567-e89b-42d3-a456-426614174000", "Driver");
    game.updateSettings({ fpsLimit: 30 });
    expect(game.getClockStatus()).toEqual(before);
  });
});

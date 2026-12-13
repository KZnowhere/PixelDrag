import { describe, expect, it, vi } from "vitest";
import { createGameRuntime } from "./runtime";
import { STEP_MS } from "./clock";
import { BURNOUT_MAX_TICKS } from "../domain/burnout/session";
const start = () => { const game = createGameRuntime(); game.prepareBurnout(); game.beginBurnout(); return game; };
describe("B01 runtime integration", () => {
  it("uses the existing physics and input once per fixed tick", () => {
    const game = start(), preview = createGameRuntime();
    preview.start();
    game.input.keyDown("KeyW"); preview.input.keyDown("KeyW");
    for (let i = 0; i < 60; i++) { game.advance(STEP_MS); preview.advance(STEP_MS); }
    expect(game.getSnapshot().burnout.elapsedTicks).toBe(60);
    expect(game.getSnapshot().vehicle).toEqual(preview.getSnapshot().vehicle);
    expect(game.getSnapshot().powertrain).toEqual(preview.getSnapshot().powertrain);
    expect(game.getSnapshot().powertrain.engine.rpm).toBeGreaterThan(800);
  });
  it("finishes without resetting tire or engine state, clears held input and freezes preview", () => {
    const game = start();
    game.input.keyDown("KeyW"); game.advance(STEP_MS * 2);
    const before = game.getSnapshot(), progress = game.getProgress();
    game.finishBurnout();
    expect(game.getSnapshot()).toMatchObject({status:"paused",burnout:{phase:"completed",elapsedTicks:2,reason:"manual"}});
    expect(game.getSnapshot().vehicle).toBe(before.vehicle);
    expect(game.getSnapshot().powertrain).toBe(before.powertrain);
    expect(game.input.getSnapshot().held.throttle).toBe(false);
    game.start(); game.advance(1000);
    expect(game.getSnapshot().tick).toBe(before.tick);
    expect(game.getProgress()).toEqual(progress);
  });
  it("skip changes only lifecycle and never advances physics", () => {
    const game = createGameRuntime(), before = game.getSnapshot();
    game.prepareBurnout(); game.start(); game.advance(1000); game.skipBurnout();
    expect(game.getSnapshot()).toMatchObject({tick:0,status:"paused",burnout:{phase:"skipped",elapsedTicks:0}});
    expect(game.getSnapshot().vehicle).toBe(before.vehicle);
    expect(game.getSnapshot().powertrain).toBe(before.powertrain);
  });
  it("timeout stops exactly on the final tick even inside a catch-up batch", () => {
    const game = start(), observed = vi.fn();
    game.on("tick", observed);
    for (let i=0; i<BURNOUT_MAX_TICKS-1; i++) game.advance(STEP_MS);
    const result = game.advance(1000);
    expect(result.steps).toBe(1);
    expect(result.pendingSteps).toBe(0);
    expect(game.getSnapshot()).toMatchObject({ tick:BURNOUT_MAX_TICKS,status:"paused",burnout:{phase:"completed",reason:"timeLimit",elapsedTicks:BURNOUT_MAX_TICKS}});
    expect(observed).toHaveBeenCalledTimes(BURNOUT_MAX_TICKS);
  });
  it.each(["pause","visibility","cancel"] as const)("cancels and discards backlog on %s", reason => {
    const game = start();
    game.advance(500);
    const before = game.getSnapshot();
    if (reason==="pause") game.pause(); else if (reason==="visibility") game.discardFrameRemainder(); else game.cancelBurnout();
    expect(game.getSnapshot()).toMatchObject({ status:"paused",burnout:{phase:"cancelled",elapsedTicks:before.burnout.elapsedTicks}});
    expect(game.getClockStatus().pendingSteps).toBe(0);
    expect(game.getSnapshot().vehicle).toBe(before.vehicle);
    game.beginBurnout(); game.advance(1000);
    expect(game.getSnapshot().tick).toBe(before.tick);
  });
  it("rejects dropped-time runs in legacy clock mode", () => {
    const game = createGameRuntime(console.error,"drop");
    game.prepareBurnout();game.beginBurnout();game.advance(1000);
    expect(game.getSnapshot()).toMatchObject({status:"paused",burnout:{phase:"cancelled",reason:"timeDropped"}});
  });
  it("reset, selection and restore clear transient lifecycle without mutating profile", () => {
    const game = start();
    game.createPlayer("123e4567-e89b-42d3-a456-426614174000","Driver");
    const progress = game.getProgress();
    game.cancelBurnout(); game.selectVehicle("prototype-fwd");
    expect(game.getSnapshot().burnout.phase).toBe("idle");
    game.prepareBurnout();game.beginBurnout();game.reset();
    expect(game.getSnapshot().burnout.phase).toBe("idle");
    game.prepareBurnout();game.restoreProgress(progress);
    expect(game.getSnapshot().burnout.phase).toBe("idle");
    expect(game.getProgress()).toEqual(progress);
  });
});

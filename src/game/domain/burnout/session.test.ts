import { describe, expect, it } from "vitest";
import { BURNOUT_MAX_TICKS, canPrepareBurnout, idleBurnout, transitionBurnout, type BurnoutCommand } from "./session";
const ready = transitionBurnout(idleBurnout, "prepare");
const active = transitionBurnout(ready, "begin");
describe("B01 lifecycle", () => {
  it("prepares, begins and completes with immutable elapsed state", () => {
    const tick = transitionBurnout(active, "tick");
    expect(transitionBurnout(tick, "finish")).toEqual({ phase: "completed", elapsedTicks: 1, reason: "manual" });
    expect(Object.isFrozen(tick)).toBe(true);
    expect(active.elapsedTicks).toBe(0);
  });
  it("skips only before active and cannot restart terminal state", () => {
    const skipped = transitionBurnout(ready, "skip");
    expect(skipped).toEqual({ phase: "skipped", elapsedTicks: 0, reason: "skipped" });
    expect(transitionBurnout(active, "skip")).toBe(active);
    for (const command of ["prepare","begin","tick","finish","skip","cancel","pause","visibility","timeDropped"] as BurnoutCommand[])
      expect(transitionBurnout(skipped, command)).toBe(skipped);
  });
  it.each(["cancel","pause","visibility","timeDropped"] as const)("terminates on %s", command => {
    expect(transitionBurnout(ready, command).phase).toBe("cancelled");
    expect(transitionBurnout(transitionBurnout(active,"tick"), command).elapsedTicks).toBe(1);
  });
  it("ends exactly at tick cap; no subsequent ticks", () => {
    let state = active;
    for (let i = 0; i < BURNOUT_MAX_TICKS; i++) state = transitionBurnout(state,"tick");
    expect(state).toEqual({ phase: "completed", elapsedTicks: BURNOUT_MAX_TICKS, reason: "timeLimit" });
    expect(transitionBurnout(state,"tick")).toBe(state);
  });
  it("rejects out-of-order commands and requires a stationary paused preview", () => {
    const car = { speedMps: 0, front: { omega: 0 }, rear: { omega: 0 } };
    for (const command of ["begin","finish","skip","tick","cancel"] as const) expect(transitionBurnout(idleBurnout,command)).toBe(idleBurnout);
    expect(canPrepareBurnout("paused", idleBurnout, car)).toBe(true);
    expect(canPrepareBurnout("running", idleBurnout, car)).toBe(false);
    expect(canPrepareBurnout("paused", ready, car)).toBe(false);
    expect(canPrepareBurnout("paused", idleBurnout, {...car,speedMps:-1})).toBe(false);
    expect(canPrepareBurnout("paused", idleBurnout, {...car,front:{omega:2}})).toBe(false);
  });
});

import { describe, expect, it, vi } from "vitest";
import { FixedStepClock, STEP_MS } from "./clock";
import { ownedRuntime as createGameRuntime } from "./ownedRuntime.testSupport";
import { EventBus } from "./events";

describe("fixed clock", () => {
  it("has identical ticks at different render rates", () => {
    const run = (hz: number) => {
      const clock = new FixedStepClock();
      let ticks = 0;
      for (let i = 0; i < hz * 2; i++) clock.advance(1000 / hz, () => ticks++);
      return ticks;
    };
    expect([30, 60, 120, 144].map(run)).toEqual([120, 120, 120, 120]);
  });
  it("caps catch-up and reports dropped time", () => {
    const frame = new FixedStepClock().advance(5000, () => {});
    expect(frame.steps).toBe(8);
    expect(frame.droppedMs).toBeCloseTo(5000 - 8 * STEP_MS);
    expect(frame.alpha).toBeCloseTo(0);
  });
  it.each([-1, NaN, Infinity])("rejects delta %s", delta => {
    expect(() => new FixedStepClock().advance(delta, () => {})).toThrow(RangeError);
  });
});

describe("runtime", () => {
  it("starts paused, resumes and resets without catch-up", () => {
    const game = createGameRuntime();
    game.advance(100);
    expect(game.getSnapshot().tick).toBe(0);
    game.start();
    game.advance(STEP_MS);
    game.pause();
    game.advance(5000);
    game.start();
    game.advance(STEP_MS);
    expect(game.getSnapshot().tick).toBe(2);
    game.reset();
    expect(game.getSnapshot()).toMatchObject({ status: "paused", tick: 0, elapsedMs: 0 });
  });
  it("publishes immutable stable snapshots and unsubscribes", () => {
    const game = createGameRuntime();
    const snapshot = game.getSnapshot();
    const fn = vi.fn();
    const off = game.subscribe(fn);
    game.pause();
    expect(game.getSnapshot()).toBe(snapshot);
    expect(Object.isFrozen(snapshot.vehicle)).toBe(true);
    game.start();
    off();
    game.advance(STEP_MS);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(snapshot.status).toBe("paused");
  });
  it("publishes after state updates and isolates runtime instances", () => {
    const game = createGameRuntime();
    const other = createGameRuntime();
    const ticks: number[] = [];
    const off = game.on("tick", event => {
      expect(game.getSnapshot().tick).toBe(event.tick);
      ticks.push(event.tick);
    });
    game.start();
    game.advance(STEP_MS * 2);
    off();
    game.advance(STEP_MS);
    expect(ticks).toEqual([1, 2]);
    expect(other.getSnapshot().tick).toBe(0);
  });
  it("discards hidden-tab fraction and resets clock", () => {
    const game = createGameRuntime();
    game.start();
    game.advance(STEP_MS * .75);
    game.discardFrameRemainder();
    game.advance(STEP_MS * .5);
    expect(game.getSnapshot().tick).toBe(0);
    game.reset();
    game.start();
    game.advance(STEP_MS * .5);
    expect(game.getSnapshot().tick).toBe(0);
  });
  it("isolates event errors and rejects reentrant commands", () => {
    const report = vi.fn();
    const game = createGameRuntime(report);
    const next = vi.fn();
    game.on("tick", () => game.reset());
    game.on("tick", next);
    game.start();
    game.advance(STEP_MS * 2);
    expect(report).toHaveBeenCalledTimes(2);
    expect(next).toHaveBeenCalledTimes(2);
    expect(game.getSnapshot().tick).toBe(2);
  });
  it("emits dropped wall time in explicit legacy drop mode", () => {
    const game = createGameRuntime(console.error, "drop");
    const fn = vi.fn();
    game.on("timeDropped", fn);
    game.start();
    game.advance(5000);
    expect(fn).toHaveBeenCalledOnce();
  });
});

describe("typed events", () => {
  it("routes events by type and supports idempotent cleanup", () => {
    const bus = new EventBus<{ tick: number; pause: string }>();
    const tick = vi.fn(), pause = vi.fn();
    const off = bus.on("tick", tick);
    bus.on("pause", pause);
    bus.emit("tick", 1);
    off();
    off();
    bus.emit("tick", 2);
    expect(tick).toHaveBeenCalledExactlyOnceWith(1);
    expect(pause).not.toHaveBeenCalled();
  });
});

it("retains outstanding fixed steps for race simulation across long render frames", () => {
  const run = (frames: number[]) => {
    const clock = new FixedStepClock("retain");
    let tick = 0, speed = 0, distance = 0;
    const step = () => {
      const acceleration = ++tick < 30 ? 3 : -1;
      speed += acceleration * STEP_MS / 1000;
      distance += speed * STEP_MS / 1000;
    };
    for (const frame of frames) expect(clock.advance(frame, step).droppedMs).toBe(0);
    while (clock.pendingSteps) clock.advance(0, step);
    return { tick, distance };
  };
  expect(run([1600, 400])).toEqual(run(Array(288).fill(1000/144)));
  expect(run([2000]).tick).toBe(120);
});

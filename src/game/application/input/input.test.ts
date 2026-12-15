import { describe, expect, it, vi } from "vitest";
import { createInputController } from "./controller";
import { defaultBindings } from "./bindings";
import { ownedRuntime as createGameRuntime } from "../ownedRuntime.testSupport";
import { STEP_MS } from "../clock";

describe("input controller", () => {
  it("starts neutral and publishes stable immutable snapshots", () => {
    const input = createInputController();
    const first = input.getSnapshot();
    expect(input.consumeFrame()).toEqual({ throttle: 0, brake: 0, clutch: 0, shifts: [] });
    expect(input.getSnapshot()).toBe(first);
    expect(Object.isFrozen(first.held)).toBe(true);
  });
  it("merges keyboard and touch without premature release", () => {
    const input = createInputController();
    input.keyDown("KeyW");
    input.press("pointer:1", "throttle");
    input.keyUp("KeyW");
    expect(input.consumeFrame().throttle).toBe(1);
    input.release("pointer:1");
    expect(input.consumeFrame().throttle).toBe(0);
  });
  it("allows simultaneous pedals and independent pointer release", () => {
    const input = createInputController();
    input.press("pointer:1", "throttle");
    input.press("pointer:2", "clutch");
    input.press("pointer:3", "brake");
    expect(input.consumeFrame()).toMatchObject({ throttle: 1, brake: 1, clutch: 1 });
    input.release("pointer:2");
    expect(input.consumeFrame()).toMatchObject({ throttle: 1, brake: 1, clutch: 0 });
  });
  it("queues ordered shift edges even if released before next tick", () => {
    const input = createInputController();
    input.keyDown("KeyE");
    input.keyDown("KeyE", true);
    input.keyDown("KeyE");
    input.keyUp("KeyE");
    input.keyDown("KeyQ");
    input.keyUp("KeyQ");
    input.keyDown("KeyE");
    expect(input.consumeFrame().shifts).toEqual(["shiftUp", "shiftDown", "shiftUp"]);
    expect(input.consumeFrame().shifts).toEqual([]);
  });
  it("ignores repeated keydowns after focus loss and unbound codes", () => {
    const input = createInputController();
    expect(input.keyDown("Escape")).toBe(false);
    input.keyDown("KeyW", true);
    expect(input.consumeFrame().throttle).toBe(0);
  });
  it("clears held sources and queued edges", () => {
    const input = createInputController();
    input.keyDown("KeyW");
    input.keyDown("KeyE");
    input.clear();
    expect(input.consumeFrame()).toEqual({ throttle: 0, brake: 0, clutch: 0, shifts: [] });
  });
  it("rejects duplicate and unsupported bindings atomically", () => {
    const input = createInputController();
    const before = input.getSnapshot();
    expect(() => input.setBindings({ ...defaultBindings, throttle: "KeyS" })).toThrow(RangeError);
    expect(() => input.setBindings({ ...defaultBindings, throttle: "Tab" })).toThrow(RangeError);
    expect(input.getSnapshot()).toBe(before);
  });
  it("remaps physical keys and clears old sources", () => {
    const input = createInputController();
    input.keyDown("KeyW");
    input.setBindings({ ...defaultBindings, throttle: "ArrowUp" });
    expect(input.consumeFrame().throttle).toBe(0);
    expect(input.keyDown("KeyW")).toBe(false);
    input.keyDown("ArrowUp");
    expect(input.consumeFrame().throttle).toBe(1);
    input.setBindings(defaultBindings);
    expect(input.getSnapshot().bindings).toEqual(defaultBindings);
  });
  it("notifies only on visible changes and supports unsubscribe", () => {
    const input = createInputController();
    const listener = vi.fn();
    const off = input.subscribe(listener);
    input.keyDown("KeyW");
    input.keyDown("KeyW", true);
    input.press("pointer:1", "throttle");
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    input.clear();
    expect(listener).toHaveBeenCalledTimes(1);
  });
  it("caps queued shift commands", () => {
    const input = createInputController();
    for (let i = 0; i < 100; i++) {
      input.keyDown("KeyE");
      input.keyUp("KeyE");
    }
    expect(input.consumeFrame().shifts).toHaveLength(64);
  });
});

describe("input integration with fixed ticks", () => {
  it("samples held input on each tick and consumes shift edges once", () => {
    const game = createGameRuntime();
    const frames: unknown[] = [];
    game.on("tick", event => frames.push(event.input));
    game.start();
    game.input.keyDown("KeyW");
    game.input.keyDown("KeyE");
    game.input.keyUp("KeyE");
    game.advance(STEP_MS * 2);
    expect(frames).toEqual([
      { throttle: 1, brake: 0, clutch: 0, shifts: ["shiftUp"] },
      { throttle: 1, brake: 0, clutch: 0, shifts: [] },
    ]);
  });
  it("clears controls on pause, start and reset but keeps bindings", () => {
    const game = createGameRuntime();
    game.input.setBindings({ ...defaultBindings, throttle: "ArrowUp" });
    game.start();
    game.input.keyDown("ArrowUp");
    game.pause();
    expect(game.input.consumeFrame().throttle).toBe(0);
    game.input.keyDown("KeyE");
    game.start();
    expect(game.input.consumeFrame().shifts).toEqual([]);
    game.input.keyDown("ArrowUp");
    game.reset();
    expect(game.input.getSnapshot().held.throttle).toBe(false);
    expect(game.input.getSnapshot().bindings.throttle).toBe("ArrowUp");
  });
});

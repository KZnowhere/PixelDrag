import type { VehicleSnapshot } from "../domain/vehicle";
import { FixedStepClock, STEP_MS } from "./clock";
import { EventBus } from "./events";

export interface GameState {
  readonly status: "paused" | "running";
  readonly tick: number;
  readonly elapsedMs: number;
  readonly vehicle: Readonly<VehicleSnapshot>;
}

export type GameAction = "start" | "pause" | "reset" | "tick";
export interface GameEvents {
  stateChanged: Readonly<{ previous: GameState; current: GameState; action: GameAction }>;
  tick: Readonly<{ tick: number; deltaMs: number; elapsedMs: number }>;
  timeDropped: Readonly<{ droppedMs: number }>;
}

export function initialGameState(): GameState {
  return Object.freeze({ status: "paused", tick: 0, elapsedMs: 0,
    vehicle: Object.freeze({ distanceM: 0, speedMps: 0 }) });
}

export function reduceGameState(state: GameState, action: GameAction): GameState {
  switch (action) {
    case "start": return state.status === "running" ? state : Object.freeze({ ...state, status: "running" });
    case "pause": return state.status === "paused" ? state : Object.freeze({ ...state, status: "paused" });
    case "reset": return initialGameState();
    case "tick": {
      if (state.status !== "running") return state;
      const tick = state.tick + 1;
      return Object.freeze({ ...state, tick, elapsedMs: tick * STEP_MS });
    }
  }
}

/** Renderer-neutral external store and single-owner simulation runtime. */
export function createGameRuntime(report: (error: unknown) => void = console.error) {
  const bus = new EventBus<GameEvents>(report);
  const clock = new FixedStepClock();
  const listeners = new Set<() => void>();
  let state = initialGameState();
  let busy = false;
  const exclusive = <T>(fn: () => T): T => {
    if (busy) throw new Error("Reentrant runtime command");
    busy = true;
    try { return fn(); } finally { busy = false; }
  };
  const dispatch = (action: GameAction) => {
    const previous = state;
    const current = reduceGameState(previous, action);
    if (previous === current) return;
    state = current;
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { report(error); }
    }
    bus.emit("stateChanged", Object.freeze({ previous, current, action }));
    if (action === "tick") bus.emit("tick", Object.freeze({ tick: state.tick, deltaMs: STEP_MS, elapsedMs: state.elapsedMs }));
  };
  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    on: <K extends keyof GameEvents>(type: K, listener: (event: GameEvents[K]) => void) => bus.on(type, listener),
    start: () => exclusive(() => dispatch("start")),
    pause: () => exclusive(() => dispatch("pause")),
    reset: () => exclusive(() => { clock.reset(); dispatch("reset"); }),
    discardFrameRemainder: () => exclusive(() => clock.reset()),
    advance: (deltaMs: number) => exclusive(() => {
      if (!Number.isFinite(deltaMs) || deltaMs < 0) throw new RangeError("Invalid frame delta");
      if (state.status !== "running") return { steps: 0, droppedMs: 0, alpha: 0 };
      const result = clock.advance(deltaMs, () => dispatch("tick"));
      if (result.droppedMs > 0) bus.emit("timeDropped", Object.freeze({ droppedMs: result.droppedMs }));
      return result;
    }),
  };
}

export type GameRuntime = ReturnType<typeof createGameRuntime>;

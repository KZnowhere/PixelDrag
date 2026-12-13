import { parkedPowertrain, type PowertrainState } from "../domain/powertrain/assembly";
import { parkedVehicle, stepVehicle, stockPhysics, type PhysicsState } from "../domain/physics/vehicle";
import { dryStrip } from "../domain/physics/resistance";
import { DEFAULT_VEHICLE_ID, vehicleRegistry } from "../domain/vehicles/catalog";
import { createPlayerProfile, renamePlayer, type PlayerProfile } from "../domain/player";
import { FixedStepClock, STEP_MS, type CatchUpPolicy } from "./clock";
import { EventBus } from "./events";
import { createInputController, type InputFrame } from "./input/controller";
import { parseProgress, type SavedProgress } from "./save/schema";
import { defaultSettings, parseSettings, type GameSettings } from "./settings";

export interface GameState {
  readonly status: "paused" | "running";
  readonly tick: number;
  readonly elapsedMs: number;
  readonly vehicle: PhysicsState;
  readonly powertrain: PowertrainState;
  readonly selectedVehicleId: string;
  readonly player: PlayerProfile | null;
  readonly settings: GameSettings;
}

export type SimulationAction = "start" | "pause" | "reset" | "tick";
export type GameAction = SimulationAction | "profileCreated" | "profileRenamed" | "progressRestored" | "settingsChanged" | "vehicleSelected";
export interface GameEvents {
  stateChanged: Readonly<{ previous: GameState; current: GameState; action: GameAction }>;
  tick: Readonly<{ tick: number; deltaMs: number; elapsedMs: number; input: InputFrame }>;
  timeDropped: Readonly<{ droppedMs: number }>;
  clockInterrupted: Readonly<{ reason: "pause" | "visibility"; discardedMs: number; tick: number }>;
}

const stockPowertrain = (id: string) => vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(id));

export function initialGameState(selectedVehicleId = DEFAULT_VEHICLE_ID): GameState {
  return Object.freeze({ status: "paused", tick: 0, elapsedMs: 0,
    player: null, settings: defaultSettings, selectedVehicleId, powertrain: parkedPowertrain(stockPowertrain(selectedVehicleId)), vehicle: parkedVehicle(dryStrip.ambientC) });
}

export function reduceGameState(state: GameState, action: SimulationAction): GameState {
  switch (action) {
    case "start": return state.status === "running" ? state : Object.freeze({ ...state, status: "running" });
    case "pause": return state.status === "paused" ? state : Object.freeze({ ...state, status: "paused" });
    case "reset": return Object.freeze({ ...initialGameState(state.selectedVehicleId), player: state.player, settings: state.settings, selectedVehicleId: state.selectedVehicleId });
    case "tick": {
      if (state.status !== "running") return state;
      const tick = state.tick + 1;
      return Object.freeze({ ...state, tick, elapsedMs: tick * STEP_MS });
    }
  }
}

/** Renderer-neutral external store and single-owner simulation runtime. */
export function createGameRuntime(report: (error: unknown) => void = console.error, catchUp: CatchUpPolicy = "retain") {
  const bus = new EventBus<GameEvents>(report);
  const clock = new FixedStepClock(catchUp);
  const input = createInputController();
  const listeners = new Set<() => void>();
  let state = initialGameState();
  let setup = stockPhysics(stockPowertrain(state.selectedVehicleId));
  let busy = false;
  const exclusive = <T>(fn: () => T): T => {
    if (busy) throw new Error("Reentrant runtime command");
    busy = true;
    try { return fn(); } finally { busy = false; }
  };
  const publish = (action: GameAction, current: GameState) => {
    const previous = state;
    if (previous === current) return;
    const inputFrame = action === "tick" ? input.consumeFrame() : undefined;
    if (current.selectedVehicleId !== previous.selectedVehicleId) setup = stockPhysics(stockPowertrain(current.selectedVehicleId));
    if (inputFrame) {
      const next = stepVehicle(setup, previous.vehicle, previous.powertrain,
        { ...inputFrame, automatic: false }, dryStrip, STEP_MS / 1000);
      current = Object.freeze({ ...current, ...next });
    }
    state = current;
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { report(error); }
    }
    bus.emit("stateChanged", Object.freeze({ previous, current, action }));
    if (inputFrame) bus.emit("tick", Object.freeze({ tick: state.tick, deltaMs: STEP_MS, elapsedMs: state.elapsedMs, input: inputFrame }));
  };
  const dispatch = (action: SimulationAction) => publish(action, reduceGameState(state, action));
  return {
    input,
    selectVehicle: (id: string) => exclusive(() => {
      vehicleRegistry.getVehicle(id);
      if (state.status !== "paused") throw new Error("Pause simulation before selecting a vehicle");
      if (state.selectedVehicleId === id) return;
      clock.reset();
      input.clear();
      publish("vehicleSelected", Object.freeze({ ...initialGameState(id), settings: state.settings, player: state.player }));
    }),
    getProgress: (): SavedProgress => Object.freeze({ player: state.player, bindings: input.getSnapshot().bindings, settings: state.settings }),
    restoreProgress: (value: unknown) => exclusive(() => {
      const progress = parseProgress(value);
      clock.reset();
      input.setBindings(progress.bindings);
      publish("progressRestored", Object.freeze({ ...initialGameState(), player: progress.player, settings: progress.settings }));
    }),
    updateSettings: (patch: Partial<GameSettings>) => exclusive(() => {
      const settings = parseSettings({ ...state.settings, ...patch });
      if (JSON.stringify(settings) !== JSON.stringify(state.settings)) publish("settingsChanged", Object.freeze({ ...state, settings }));
    }),
    resetSettings: () => exclusive(() => {
      if (JSON.stringify(state.settings) !== JSON.stringify(defaultSettings)) publish("settingsChanged", Object.freeze({ ...state, settings: defaultSettings }));
    }),
    createPlayer: (id: string, name: string) => exclusive(() => {
      if (state.player) throw new Error("A player profile already exists in this session");
      const player = createPlayerProfile(id, name);
      publish("profileCreated", Object.freeze({ ...state, player }));
      return player;
    }),
    renamePlayer: (name: string) => exclusive(() => {
      if (!state.player) throw new Error("Create a player profile first");
      const player = renamePlayer(state.player, name);
      if (player !== state.player) publish("profileRenamed", Object.freeze({ ...state, player }));
      return player;
    }),
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    on: <K extends keyof GameEvents>(type: K, listener: (event: GameEvents[K]) => void) => bus.on(type, listener),
    start: () => exclusive(() => { if (state.status !== "running") input.clear(); dispatch("start"); }),
    pause: () => exclusive(() => {
      const running = state.status === "running";
      const discardedMs = clock.discard();
      input.clear(); dispatch("pause");
      if (running || discardedMs > 0) bus.emit("clockInterrupted", Object.freeze({ reason: "pause", discardedMs, tick: state.tick }));
    }),
    reset: () => exclusive(() => { clock.reset(); input.clear(); dispatch("reset"); }),
    getClockStatus: () => Object.freeze({ policy: catchUp, pendingSteps: clock.pendingSteps, pendingMs: clock.pendingMs }),
    discardFrameRemainder: () => exclusive(() => {
      const discardedMs = clock.discard();
      input.clear();
      if (state.status === "running" || discardedMs > 0) bus.emit("clockInterrupted", Object.freeze({ reason: "visibility", discardedMs, tick: state.tick }));
    }),
    advance: (deltaMs: number) => exclusive(() => {
      if (!Number.isFinite(deltaMs) || deltaMs < 0) throw new RangeError("Invalid frame delta");
      if (state.status !== "running") return { steps: 0, droppedMs: 0, alpha: 0, pendingSteps: clock.pendingSteps, pendingMs: clock.pendingMs };
      const result = clock.advance(deltaMs, () => dispatch("tick"));
      if (result.droppedMs > 0) bus.emit("timeDropped", Object.freeze({ droppedMs: result.droppedMs }));
      return result;
    }),
  };
}

export type GameRuntime = ReturnType<typeof createGameRuntime>;

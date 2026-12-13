import { parkedPowertrain, stepPowertrain, type PowertrainState } from "../domain/powertrain/assembly";
import type { VehicleSnapshot } from "../domain/vehicle";
import { DEFAULT_VEHICLE_ID, vehicleRegistry } from "../domain/vehicles/catalog";
import { createPlayerProfile, renamePlayer, type PlayerProfile } from "../domain/player";
import { FixedStepClock, STEP_MS } from "./clock";
import { EventBus } from "./events";
import { createInputController, type InputFrame } from "./input/controller";
import { parseProgress, type SavedProgress } from "./save/schema";
import { defaultSettings, parseSettings, type GameSettings } from "./settings";

export interface GameState {
  readonly status: "paused" | "running";
  readonly tick: number;
  readonly elapsedMs: number;
  readonly vehicle: Readonly<VehicleSnapshot>;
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
}

const stockPowertrain = (id: string) => vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(id));

export function initialGameState(selectedVehicleId = DEFAULT_VEHICLE_ID): GameState {
  return Object.freeze({ status: "paused", tick: 0, elapsedMs: 0,
    player: null, settings: defaultSettings, selectedVehicleId, powertrain: parkedPowertrain(stockPowertrain(selectedVehicleId)), vehicle: Object.freeze({ distanceM: 0, speedMps: 0 }) });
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
export function createGameRuntime(report: (error: unknown) => void = console.error) {
  const bus = new EventBus<GameEvents>(report);
  const clock = new FixedStepClock();
  const input = createInputController();
  const listeners = new Set<() => void>();
  let state = initialGameState();
  let assembly = stockPowertrain(state.selectedVehicleId);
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
    if (current.selectedVehicleId !== previous.selectedVehicleId) assembly = stockPowertrain(current.selectedVehicleId);
    if (inputFrame) {
      const frontOmega = previous.vehicle.speedMps / assembly.chassis.frontTireRadiusM;
      const rearOmega = previous.vehicle.speedMps / assembly.chassis.rearTireRadiusM;
      const powertrain = stepPowertrain(assembly, previous.powertrain, inputFrame, frontOmega, rearOmega, STEP_MS / 1000);
      current = Object.freeze({ ...current, powertrain });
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
    pause: () => exclusive(() => { input.clear(); dispatch("pause"); }),
    reset: () => exclusive(() => { clock.reset(); input.clear(); dispatch("reset"); }),
    discardFrameRemainder: () => exclusive(() => { clock.reset(); input.clear(); }),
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

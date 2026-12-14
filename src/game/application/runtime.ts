import { validateInvitation } from "../domain/career";
import { advanceCup, assertCupEdit } from "../domain/cup";
import { settleFinish } from "../domain/economy/settlement";
import { parsePendingRace } from "../domain/economy/pendingRace";
import { assist, type Assists } from "./assist";
import { calibrate } from "../domain/tuning";
import { parseProgression, type PlayerProgression } from "../domain/progression";
import type { RaceReceiptRef } from "../domain/racing/resultReceipt";
import { active, fitted } from "../domain/workshop";
import { mechanicalKey, ownedMechanicalKey, performancePartIds } from "../domain/parts/mechanical";
import { createMatchHost, cancelMatch, type AiMatch, type MatchSelection } from "./ai/match";
import { isTerminalRace } from "../domain/ai/matchResult";
import {
  beginTelemetry,
  advanceTelemetry,
  closeTelemetry,
  type RaceTelemetry,
} from "../domain/racing/telemetry";
import type { TimedRaceFinish } from "../domain/racing/timing";
import { idlePostRace, synchronizePostRace, isPostRaceMotionActive, isAnyRunoffActive, type PostRaceState } from "../domain/racing/postRace";
import { planRunoffLength, runoffAtRest, runoffPedals, runoffBrakeCapability } from "../domain/racing/runoff";
import { idleRace, synchronizeRace, advanceRaceDistance, type RaceState } from "../domain/racing/session";
import { DEFAULT_RACE_DISTANCE, resolveRaceDistance, type RaceDistanceId } from "../domain/racing/distances";
import {
  idleRaceHandoff,
  beginRaceHandoff,
  resolveRaceHandoff,
  interruptRaceHandoff,
  isRaceHandoffOpen,
  type RaceHandoff,
  type RaceStart,
  type LaunchPurpose,
  type HandoffReason,
} from "../domain/burnout/raceHandoff";
import {
  idleTree,
  startTree,
  stepTree,
  cancelTree,
  isTreeWaiting,
  TREE_MAX_FRAME_MS,
  type TreeState,
  type TreeMode,
  type TreeCancelReason,
} from "../domain/burnout/tree";
import {
  idleStaging,
  canReady,
  STAGE_END_M,
  stagingPosition,
  beginStaging,
  configureLaunch,
  armStaging,
  releasePractice,
  cancelStaging,
  isStagingOpen,
  stepStaging,
  stagingDriverInput,
  type StagingState,
  type StageReason,
} from "../domain/burnout/staging";
import {
  canPrepareBurnout,
  idleBurnout,
  isBurnoutOpen,
  transitionBurnout,
  type BurnoutCommand,
  type BurnoutState,
} from "../domain/burnout/session";
import { burnoutDriverInput } from "../domain/burnout/drivePolicy";
import { emptyPowertrain, parkedPowertrain, type PowertrainState } from "../domain/powertrain/assembly";
import { parkedVehicle, stepVehicle, stockPhysics, type PhysicsState } from "../domain/physics/vehicle";
import { DEFAULT_TRACK_ID, resolveTrack, type TrackId } from "../domain/racing/tracks";
import { vehicleRegistry } from "../domain/vehicles/catalog";
import { playableCatalog } from "../domain/vehicles/availability";
import { assertLegacyOwnershipPreserved, choosePlayableModel, projectVehicleOwnership } from "../domain/vehicles/legacyOwnership";
import { parseWalletLedger, type WalletLedger } from "../domain/economy/ledger";
import { validateBalance } from "../domain/economy/wallet";
import { createPlayerProfile, renamePlayer, type PlayerProfile } from "../domain/player";
import { FixedStepClock, STEP_MS, type CatchUpPolicy } from "./clock";
import { EventBus } from "./events";
import { createInputController, type InputFrame } from "./input/controller";
import { parseProgress, type SavedProgress } from "./save/schema";
import { defaultSettings, parseSettings, type GameSettings } from "./settings";

export interface GameState {
  readonly nitrousTicks: number;
  readonly status: "paused" | "running";
  readonly tick: number;
  readonly elapsedMs: number;
  readonly vehicle: PhysicsState;
  readonly burnout: BurnoutState;
  readonly staging: StagingState;
  readonly tree: TreeState;
  readonly raceHandoff: RaceHandoff;
  readonly race: RaceState;
  readonly postRace: PostRaceState;
  /** Session-only identity of the record produced by this exact run. */
  readonly raceReceipt: RaceReceiptRef | null;
  readonly aiMatch: AiMatch | null;
  readonly raceTelemetry: RaceTelemetry | null;
  readonly raceDistanceId: RaceDistanceId;
  readonly trackId: TrackId;
  readonly powertrain: PowertrainState;
  readonly selectedVehicleId: string | null;
  readonly player: PlayerProfile | null;
  readonly settings: GameSettings;
}

/** Configuration is transient and editable only before preparation or the first simulation tick. */
export function canConfigureRaceDistance(state: GameState): boolean {
  return (
    state.status === "paused" &&
    state.tick === 0 &&
    state.burnout.phase === "idle" &&
    state.race.phase === "idle"
  );
}

export type SimulationAction = "start" | "pause" | "reset" | "tick";
export type GameAction =
  | SimulationAction
  | "profileCreated"
  | "profileRenamed"
  | "progressRestored"
  | "settingsChanged"
  | "vehicleSelected"
  | "burnoutChanged"
  | "stagingChanged"
  | "treeChanged"
  | "raceHandoffChanged"
  | "raceDistanceChanged"
  | "trackChanged"
  | "opponentChanged"
  | "walletCommitted";
export interface GameEvents {
  stateChanged: Readonly<{ previous: GameState; current: GameState; action: GameAction }>;
  tick: Readonly<{ tick: number; deltaMs: number; elapsedMs: number; input: InputFrame }>;
  raceStarted: RaceStart;
  raceFinished: TimedRaceFinish;
  postRaceChanged: Readonly<{ previous: PostRaceState; current: PostRaceState }>;
  timeDropped: Readonly<{ droppedMs: number }>;
  clockInterrupted: Readonly<{ reason: "pause" | "visibility"; discardedMs: number; tick: number }>;
}

export function requireVehicleId(id: string | null): string {
  if (id === null) throw new Error("No available vehicle selected");
  return id;
}

const stockPowertrain = (id: string) =>
  vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(id));

export function initialGameState(
  selectedVehicleId: string | null = playableCatalog.fixtures ? playableCatalog.listVehicles()[0]?.id ?? null : null,
  raceDistanceId: RaceDistanceId = DEFAULT_RACE_DISTANCE,
  trackId: TrackId = DEFAULT_TRACK_ID,
): GameState {
  const road = resolveTrack(trackId).road;
  return Object.freeze({
    status: "paused",
    tick: 0,
    nitrousTicks: 0,
    elapsedMs: 0,
    player: null,
    settings: defaultSettings,
    burnout: idleBurnout,
    staging: idleStaging,
    tree: idleTree,
    raceHandoff: idleRaceHandoff,
    race: idleRace,
    postRace: idlePostRace,
    raceReceipt: null,
    aiMatch: null,
    raceTelemetry: null,
    raceDistanceId,
    trackId,
    selectedVehicleId,
    powertrain: selectedVehicleId === null ? emptyPowertrain(road.ambientC) :
      parkedPowertrain(stockPowertrain(selectedVehicleId), road.ambientC),
    vehicle: parkedVehicle(road.ambientC),
  });
}

export function reduceGameState(state: GameState, action: SimulationAction): GameState {
  switch (action) {
    case "start":
      return state.selectedVehicleId === null || state.status === "running" ? state : Object.freeze({ ...state, status: "running" });
    case "pause":
      return state.status === "paused" ? state : Object.freeze({ ...state, status: "paused" });
    case "reset":
      return Object.freeze({
        ...initialGameState(state.selectedVehicleId, state.raceDistanceId, state.trackId),
        player: state.player,
        settings: state.settings,
        selectedVehicleId: state.selectedVehicleId,
      });
    case "tick": {
      if (state.status !== "running") return state;
      const tick = state.tick + 1;
      return Object.freeze({ ...state, tick, elapsedMs: tick * STEP_MS });
    }
  }
}

/** Renderer-neutral external store and single-owner simulation runtime. */
export function createGameRuntime(
  report: (error: unknown) => void = console.error,
  catchUp: CatchUpPolicy = "retain",
  availability = playableCatalog,
) {
  const bus = new EventBus<GameEvents>(report);
  const clock = new FixedStepClock(catchUp);
  const input = createInputController();
  const listeners = new Set<() => void>();
  const chooseVehicle = (p?: PlayerProgression, preferred?: string | null) =>
    choosePlayableModel(p, preferred, availability);
  let state = initialGameState(chooseVehicle());
  const canDrive = () => !state.player?.pendingRace && state.selectedVehicleId !== null && availability.has(state.selectedVehicleId) &&
    (availability.fixtures || (!!state.player?.progression?.vehicles.some(car => car.configuration.vehicleId === state.selectedVehicleId) &&
      !projectVehicleOwnership(state.player.progression, availability).blockedEvent));
  const setupKey = (id: string | null, garage?: PlayerProgression) => {
    if (id === null) return null;
    const car = active(garage, id);
    return car ? ownedMechanicalKey(car) : mechanicalKey(vehicleRegistry.stockConfiguration(id));
  };
  let selectedKey = setupKey(state.selectedVehicleId, state.player?.progression);
  let selectedSetup = state.selectedVehicleId === null ? null : calibrate(stockPhysics(stockPowertrain(state.selectedVehicleId)));
  let selectedHardware = performancePartIds(active(state.player?.progression, state.selectedVehicleId)?.installed);
  const requireSetup = () => {
    if (!selectedSetup) throw new Error("No available vehicle selected");
    return selectedSetup;
  };
  let applied = Object.freeze({ throttle: 0 as number, brake: 0 as number, clutch: 0 as number });
  let assists: Assists = { stage: false, automatic: false };
  let matchHost: ReturnType<typeof createMatchHost> | null = null;
  let busy = false;
  const exclusive = <T>(fn: () => T): T => {
    if (busy) throw new Error("Reentrant runtime command");
    busy = true;
    try {
      return fn();
    } finally {
      busy = false;
    }
  };
  const publish = (action: GameAction, current: GameState) => {
    const previous = state;
    if (previous === current) return;
    const inputFrame = action === "tick" && previous.selectedVehicleId !== null ? assist(previous, input.consumeFrame(), assists) : undefined;
    if (current.selectedVehicleId !== previous.selectedVehicleId ||
        current.player?.progression !== previous.player?.progression) {
      const key = setupKey(current.selectedVehicleId, current.player?.progression);
      if (key !== selectedKey) {
        selectedSetup = current.selectedVehicleId === null ? null : calibrate(
          fitted(current.selectedVehicleId, current.player?.progression),
          active(current.player?.progression, current.selectedVehicleId)?.tune,
        );
        selectedHardware = performancePartIds(active(current.player?.progression, current.selectedVehicleId)?.installed);
        selectedKey = key;
      }
    }
    const setup = selectedSetup;
    if (!setup) applied = Object.freeze({ throttle: 0, brake: 0, clutch: 0 });
    if (
      setup && current.selectedVehicleId !== null && current.tick === 0 &&
      current.status === "paused" &&
      active(current.player?.progression, current.selectedVehicleId) &&
      ["walletCommitted", "progressRestored", "vehicleSelected", "reset", "trackChanged"].includes(action)
    )
      current = Object.freeze({
        ...current,
        powertrain: parkedPowertrain(setup.powertrain, resolveTrack(current.trackId).road.ambientC),
      });
    const playerFinished = previous.race.phase === "finished";
    const mayStepPlayer = playerFinished
      ? isPostRaceMotionActive(previous.postRace)
      : !(previous.aiMatch && isTerminalRace(previous.race));
    if (setup && previous.selectedVehicleId !== null && inputFrame && mayStepPlayer) {
      const spraying =
        previous.race.phase === "racing" &&
        previous.nitrousTicks < 240 &&
        input.getSnapshot().auxiliary &&
        inputFrame.throttle > 0.8 &&
        inputFrame.clutch < 0.2 &&
        previous.powertrain.engine.rpm >= setup.spray &&
        !previous.powertrain.gearbox.shiftRemainingS &&
        selectedHardware.includes("n2o");
      if (spraying) current = Object.freeze({ ...current, nitrousTicks: previous.nitrousTicks + 1 });
      const pedals = {
        ...inputFrame,
        // Ignore held controls after timing completes; the shutdown controller
        // drives the original physical brake, clutch and tire model.
        ...(previous.race.phase === "finished" ? runoffPedals(
          previous.tick - previous.race.finish.snapshotTick, previous.vehicle.speedMps, runoffBrakeCapability(setup),
        ) : {}),
        automatic: assists.automatic && previous.race.phase === "racing",
        engineControls: { ecu: setup.ecu, nitrous: spraying },
      };
      let driver =
        previous.burnout.phase === "active"
          ? burnoutDriverInput(setup.powertrain.drive, pedals)
          : stagingDriverInput(
              previous.tree.phase === "green"
                ? { ...previous.staging, limiterEnabled: false }
                : previous.staging,
              setup.powertrain.engine,
              pedals,
            );
      if (!playerFinished && input.getSnapshot().auxiliary) {
        const hardware = selectedHardware;
        if (previous.burnout.phase === "active" && hardware?.includes("lock"))
          driver = { ...driver, holdAxle: "front" };
        if (previous.staging.phase === "ready" && hardware?.includes("trans"))
          driver = { ...driver, brake: 1, holdAxle: "rear", clutch: 0 };
      }
      const road = resolveTrack(previous.trackId).road;
      applied = Object.freeze({ throttle: driver.throttle, brake: driver.brake, clutch: driver.clutch });
      const next = stepVehicle(setup, previous.vehicle, previous.powertrain, driver, road, STEP_MS / 1000);
      const burnout = transitionBurnout(previous.burnout, "tick");
      let tree = previous.tree;
      let raceHandoff = previous.raceHandoff;
      let staging: StagingState;
      if (isTreeWaiting(tree)) {
        tree = stepTree(
          tree,
          stagingPosition(previous.staging, previous.vehicle.distanceM),
          stagingPosition(previous.staging, next.vehicle.distanceM),
          next.powertrain.gearbox.gear === 1 && next.powertrain.gearbox.shiftRemainingS === 0,
        );
        raceHandoff = resolveRaceHandoff(raceHandoff, tree, {
          configuration:
            active(previous.player?.progression, previous.selectedVehicleId)?.configuration ??
            vehicleRegistry.stockConfiguration(previous.selectedVehicleId),
          road,
          burnout,
          staging: previous.staging,
          tick: current.tick,
          vehicle: next.vehicle,
          powertrain: next.powertrain,
        });
        staging =
          raceHandoff.phase === "active"
            ? Object.freeze({ ...previous.staging, phase: "handedOff", launchTicks: 0 })
            : raceHandoff.phase === "invalid"
              ? cancelStaging(previous.staging, "cancelled")
              : tree.phase === "launched"
                ? Object.freeze({ ...previous.staging, phase: "launched", launchTicks: 0 })
                : tree.phase === "red" || tree.phase === "cancelled"
                  ? cancelStaging(previous.staging, "cancelled")
                  : previous.staging;
      } else staging = stepStaging(previous.staging, next.vehicle, next.powertrain);
      const ended =
        (previous.burnout.phase === "active" && burnout.phase === "completed") ||
        (isStagingOpen(previous.staging) && !isStagingOpen(staging) && raceHandoff.phase !== "active");
      if (ended) input.clear();
      current = Object.freeze({
        ...current,
        ...next,
        burnout,
        staging,
        tree,
        raceHandoff,
        status: ended ? "paused" : current.status,
      });
    }
    let race = synchronizeRace(current.race, current.raceHandoff, current.raceDistanceId, current.trackId);
    if (inputFrame && previous.race.phase === "racing" && race.phase === "racing") {
      race = advanceRaceDistance(
        race,
        previous.vehicle,
        current.vehicle,
        previous.elapsedMs,
        current.elapsedMs,
        current.tick,
      );
    }
    let telemetry = current.raceTelemetry;
    if (setup && race.phase === "racing" && previous.race.phase === "awaitingLaunch" && inputFrame) {
      telemetry = beginTelemetry(race.start, inputFrame, setup.powertrain.drive.frontFraction);
    } else if (telemetry && previous.race.phase === "racing") {
      if (inputFrame && "timing" in race)
        telemetry = advanceTelemetry(
          telemetry,
          current.tick,
          current.elapsedMs,
          current.vehicle,
          current.powertrain,
          inputFrame,
          race.timing.elapsedMs,
          race.phase !== "racing",
        );
      else if (race.phase === "aborted") telemetry = closeTelemetry(telemetry);
    }
    if (telemetry !== current.raceTelemetry)
      current = Object.freeze({ ...current, raceTelemetry: telemetry });
    if (current.raceHandoff.phase === "active" && (race.phase === "finished" || race.phase === "aborted")) {
      input.clear();
      current = Object.freeze({
        ...current,
        race,
        status: race.phase === "finished" ? current.status : "paused",
        raceHandoff: interruptRaceHandoff(
          current.raceHandoff,
          race.phase === "finished" ? "raceFinished" : race.reason,
        ),
      });
    } else if (race !== current.race) current = Object.freeze({ ...current, race });
    if (inputFrame && current.aiMatch && matchHost) {
      let match = current.aiMatch;
      if (match.phase === "preparing" && isStagingOpen(current.staging) && current.tree.phase === "idle")
        match = matchHost.prepare(match, current.tick);
      else if (match.phase === "running" || (match.phase === "complete" && isPostRaceMotionActive(match.postRace))) {
        match = matchHost.step(match, current.race, current.tick);
        if (isTerminalRace(current.race)) input.clear();
        current = Object.freeze({
          ...current,
          status: match.phase === "running" || isPostRaceMotionActive(match.postRace) || current.race.phase === "finished" ? "running" : "paused",
        });
      }
      if (match !== current.aiMatch) current = Object.freeze({ ...current, aiMatch: match });
    }
    // Official timing is already frozen. Motion and result availability now
    // have their own lifecycle; an unresolved rival must keep the clock alive.
    const finish = current.race.phase === "finished" ? current.race.finish : null;
    const postRace = synchronizePostRace(
      current.postRace, finish?.snapshotTick ?? null, current.tick,
      current.aiMatch?.phase === "running",
      {
        atRest: runoffAtRest(current.vehicle.speedMps, current.vehicle.front.omega, current.vehicle.rear.omega),
        travelM: finish ? current.vehicle.distanceM - finish.finishBeamM : 0,
        remainingM: finish && setup ? planRunoffLength(
          current.postRace.phase === "idle" ? finish.finishSpeedMps : current.vehicle.speedMps,
          runoffBrakeCapability(setup), resolveTrack(current.trackId).road.grip,
        ) : 100,
      },
      action !== "tick" && current.status === "paused",
    );
    if (postRace !== current.postRace) current = Object.freeze({ ...current, postRace });
    // A non-tick interruption of a decided race ends remaining visual motion
    // but must never rewrite the official winner or create another reward.
    if (action !== "tick" && current.status === "paused" && current.aiMatch?.phase === "complete" &&
        isPostRaceMotionActive(current.aiMatch.postRace))
      current = Object.freeze({...current,aiMatch:cancelMatch(current.aiMatch,"pause")});
    if (inputFrame && isTerminalRace(current.race) && current.aiMatch?.phase !== "running" &&
        !isAnyRunoffActive(postRace,current.aiMatch?.postRace) && current.status === "running") {
      input.clear();
      current = Object.freeze({ ...current, status: "paused" });
    }
    if (!current.aiMatch) matchHost = null;
    if (
      current.player &&
      current.race.phase === "finished" &&
      current.aiMatch?.phase !== "running" &&
      (previous.race.phase !== "finished" || previous.aiMatch?.phase === "running")
    ) {
      const finish = current.race.finish;
      const recordId = crypto.randomUUID();
      const pass = {
        id: recordId,
        completedAt: new Date().toISOString(),
        trackId: current.trackId,
        distanceId: current.raceDistanceId,
        vehicleId: requireVehicleId(current.selectedVehicleId),
        rtMs: finish.reactionMs,
        etMs: finish.etMs,
        trapMps: finish.trapSpeedMps ?? finish.finishSpeedMps,
      };
      const outcome = current.aiMatch?.outcome ?? null;
      const rules = current.aiMatch?.selection.competitive ? current.aiMatch.selection : undefined;
      if (rules && outcome && outcome !== "noContest") {
        if (current.player.pendingRace) throw new Error("Claim previous race reward first");
        const pendingRace = parsePendingRace({playerId:current.player.id, pass, outcome, rules}, current.player.id)!;
        // Validate event eligibility with the existing pure settlement engine, but discard
        // the projected profile. Only the profile repository can commit the award.
        settleFinish(current.player, pass, outcome, rules, availability);
        current = Object.freeze({ ...current, player: Object.freeze({...current.player,pendingRace}),
          raceReceipt: Object.freeze({playerId:current.player.id,recordId}) });
      } else {
        const player = settleFinish(current.player, pass, outcome, rules, availability);
        const raceReceipt = player.progression?.raceHistory.some(record => record.id === recordId)
          ? Object.freeze({ playerId: player.id, recordId }) : null;
        current = Object.freeze({ ...current, player, raceReceipt });
      }
    }
    const cup = current.player?.progression?.bracket,
      match = current.aiMatch;
    if (
      current.race.phase !== "finished" &&
      cup &&
      current.player?.progression &&
      match?.phase === "complete" &&
      previous.aiMatch?.phase === "running" &&
      match.selection.cupId === cup.id &&
      match.selection.round === cup.round &&
      (match.outcome === "player" || match.outcome === "opponent")
    ) {
      current = Object.freeze({
        ...current,
        player: Object.freeze({
          ...current.player,
          progression: parseProgression(advanceCup(current.player.progression, match.outcome === "player")),
        }),
      });
    }
    state = current;
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        report(error);
      }
    }
    bus.emit("stateChanged", Object.freeze({ previous, current, action }));
    if (previous.raceHandoff.phase !== "active" && current.raceHandoff.phase === "active")
      bus.emit("raceStarted", current.raceHandoff.start);
    if (previous.race.phase !== "finished" && current.race.phase === "finished")
      bus.emit("raceFinished", current.race.finish);
    if (previous.postRace !== current.postRace)
      bus.emit("postRaceChanged", Object.freeze({ previous: previous.postRace, current: current.postRace }));
    if (inputFrame)
      bus.emit(
        "tick",
        Object.freeze({ tick: state.tick, deltaMs: STEP_MS, elapsedMs: state.elapsedMs, input: inputFrame }),
      );
  };
  const dispatch = (action: SimulationAction) => publish(action, reduceGameState(state, action));
  const burnoutCommand = (command: BurnoutCommand) => {
    if ((command === "prepare" || command === "begin" || command === "skip") && !canDrive()) return;
    if (command === "prepare" && !canPrepareBurnout(state.status, state.burnout, state.vehicle)) return;
    const burnout = transitionBurnout(state.burnout, command);
    if (burnout === state.burnout) return;
    clock.reset();
    input.clear();
    publish(
      "burnoutChanged",
      Object.freeze({ ...state, burnout, status: burnout.phase === "active" ? "running" : "paused" }),
    );
  };
  const publishStaging = (staging: StagingState, status: GameState["status"]) => {
    if (staging === state.staging) return;
    if (status !== state.status) {
      clock.reset();
      input.clear();
    }
    publish("stagingChanged", Object.freeze({ ...state, staging, status }));
  };
  const interruptStaging = (reason: StageReason) => {
    const staging = cancelStaging(state.staging, reason);
    if (staging === state.staging) return;
    const tree = cancelTree(
      state.tree,
      reason === "overshoot" ? "leftStage" : reason === "practiceLimit" ? "cancelled" : reason,
    );
    clock.reset();
    input.clear();
    publish(
      "stagingChanged",
      Object.freeze({
        ...state,
        staging,
        tree,
        raceHandoff: interruptRaceHandoff(state.raceHandoff, tree.reason ?? "cancelled"),
        status: "paused",
      }),
    );
  };
  const interruptTree = (reason: TreeCancelReason) => {
    if (!isTreeWaiting(state.tree)) return;
    clock.reset();
    input.clear();
    publish(
      "treeChanged",
      Object.freeze({
        ...state,
        tree: cancelTree(state.tree, reason),
        staging: cancelStaging(state.staging, "cancelled"),
        raceHandoff: interruptRaceHandoff(state.raceHandoff, reason),
        status: "paused",
      }),
    );
  };
  const stopRaceHandoff = (reason: HandoffReason) => {
    if (state.raceHandoff.phase !== "active") return;
    clock.reset();
    input.clear();
    publish(
      "raceHandoffChanged",
      Object.freeze({
        ...state,
        raceHandoff: interruptRaceHandoff(state.raceHandoff, reason),
        status: "paused",
      }),
    );
  };
  const interruptMatch = (reason: HandoffReason) => {
    if (state.aiMatch?.phase !== "running") return;
    clock.reset();
    input.clear();
    publish(
      "opponentChanged",
      Object.freeze({
        ...state,
        aiMatch: cancelMatch(state.aiMatch, reason),
        raceHandoff: interruptRaceHandoff(state.raceHandoff, reason),
        tree: cancelTree(
          state.tree,
          reason === "previewStopped" ? "cancelled" : (reason as TreeCancelReason),
        ),
        staging: cancelStaging(state.staging, "cancelled"),
        status: "paused",
      }),
    );
  };
  return {
    input,
    configureOpponent: (selection: MatchSelection | null) =>
      exclusive(() => {
        if (!canConfigureRaceDistance(state)) return;
        if (selection) {
          if (state.player?.pendingRace) throw new Error("Claim pending race reward first");
          if (!canDrive()) throw new Error("Vehicle unavailable in the playable catalog");
          availability.require(requireVehicleId(state.selectedVehicleId));
          if (selection.fixedVehicle) availability.require(selection.fixedVehicle);
        }
        const bracket = state.player?.progression?.bracket;
        if (bracket) {
          const o = bracket.opponents[bracket.round];
          if (
            !selection?.competitive ||
            selection.cupId !== bracket.id ||
            selection.round !== bracket.round ||
            selection.fixedVehicle !== o.vehicle ||
            selection.seed !== o.seed ||
            selection.difficulty !== o.difficulty ||
            state.raceDistanceId !== "quarter" ||
            state.trackId !== "professional"
          )
            throw Error("Locked bracket");
        } else if (selection?.cupId) throw Error("Inactive bracket");
        if (selection?.rival !== undefined) {
          if (state.trackId !== "professional") throw Error("Rivals race on the pro strip");
          validateInvitation(
            state.player?.progression,
            { ...selection, rival: selection.rival },
            state.raceDistanceId,
            availability,
          );
        }
        const host = selection ? createMatchHost(selection, state.trackId, state.raceDistanceId, availability) : null;
        if (host) availability.require(host.initial.definition.configuration.vehicleId);
        matchHost = host;
        publish("opponentChanged", Object.freeze({ ...state, aiMatch: host?.initial ?? null }));
      }),
    configureTrack: (id: TrackId) =>
      exclusive(() => {
        const road = resolveTrack(id).road;
        if (!canConfigureRaceDistance(state) || id === state.trackId) return;
        clock.reset();
        input.clear();
        publish(
          "trackChanged",
          Object.freeze({
            ...state,
            trackId: id,
            aiMatch: null,
            vehicle: parkedVehicle(road.ambientC),
            powertrain: selectedSetup ? parkedPowertrain(selectedSetup.powertrain, road.ambientC) : emptyPowertrain(road.ambientC),
          }),
        );
      }),
    configureRaceDistance: (id: RaceDistanceId) =>
      exclusive(() => {
        resolveRaceDistance(id);
        if (!canConfigureRaceDistance(state) || id === state.raceDistanceId) return;
        publish("raceDistanceChanged", Object.freeze({ ...state, raceDistanceId: id, aiMatch: null }));
      }),
    stopRacePreview: () =>
      exclusive(() => {
        if (state.aiMatch?.phase === "running") interruptMatch("previewStopped");
        else if (isAnyRunoffActive(state.postRace,state.aiMatch?.postRace)) {
          clock.discard();
          input.clear();
          dispatch("pause");
        } else stopRaceHandoff("previewStopped");
      }),
    beginStaging: () =>
      exclusive(() => {
        if (!canDrive() || state.status !== "paused") return;
        const setup = requireSetup();
        const stage = beginStaging(
          state.burnout,
          state.staging,
          state.vehicle.distanceM,
          setup.powertrain.engine,
        );
        publishStaging(
          setup.launch ? configureLaunch(stage, setup.powertrain.engine, true, setup.launch) : stage,
          "running",
        );
      }),
    configureLaunch: (enabled: boolean, rpm: number) =>
      exclusive(() => {
        if (canDrive() && state.tree.phase === "idle")
          publishStaging(configureLaunch(state.staging, requireSetup().powertrain.engine, enabled, rpm), state.status);
      }),
    armStaging: () =>
      exclusive(() => {
        if (canDrive()) publishStaging(armStaging(state.staging, state.vehicle, state.powertrain), state.status);
      }),
    releasePractice: () =>
      exclusive(() => {
        if (canDrive() && state.tree.phase === "idle")
          publishStaging(releasePractice(state.staging, state.vehicle, state.powertrain), state.status);
      }),
    startTree: (mode: TreeMode, purpose: LaunchPurpose = "practice") =>
      exclusive(() => {
        if (!canDrive()) return;
        if (purpose !== "practice" && purpose !== "race") throw new RangeError("Invalid launch purpose");
        if (
          state.status !== "running" ||
          state.tree.phase !== "idle" ||
          state.staging.phase !== "ready" ||
          !canReady(state.staging, state.vehicle, state.powertrain) ||
          stagingPosition(state.staging, state.vehicle.distanceM) >= STAGE_END_M ||
          clock.pendingSteps > 0
        )
          return;
        if (state.player?.progression?.bracket && (purpose !== "race" || !state.aiMatch?.selection.cupId)) return;
        if (purpose === "race" && state.aiMatch && (!state.aiMatch.ready || !matchHost)) return;
        const aiMatch =
          purpose === "race" && state.aiMatch && matchHost
            ? matchHost.begin(state.aiMatch, mode, state.tick)
            : state.aiMatch;
        publish(
          "treeChanged",
          Object.freeze({
            ...state,
            aiMatch,
            tree: startTree(mode),
            raceHandoff: purpose === "race" ? beginRaceHandoff(state.raceHandoff) : state.raceHandoff,
          }),
        );
      }),
    cancelStaging: () =>
      exclusive(() => {
        if (state.aiMatch?.phase === "running") interruptMatch("cancelled");
        else interruptStaging("cancelled");
      }),
    prepareBurnout: () => exclusive(() => burnoutCommand("prepare")),
    beginBurnout: () => exclusive(() => burnoutCommand("begin")),
    finishBurnout: () => exclusive(() => burnoutCommand("finish")),
    skipBurnout: () => exclusive(() => burnoutCommand("skip")),
    cancelBurnout: () => exclusive(() => burnoutCommand("cancel")),
    selectVehicle: (id: string) =>
      exclusive(() => {
        vehicleRegistry.getVehicle(id);
        availability.require(id);
        if (!availability.fixtures && !state.player?.progression?.vehicles.some(car => car.configuration.vehicleId === id))
          throw new Error("Select an owned vehicle");
        if (state.status !== "paused") throw new Error("Pause simulation before selecting a vehicle");
        if (state.selectedVehicleId === id || state.player?.progression?.bracket) return;
        clock.reset();
        input.clear();
        publish(
          "vehicleSelected",
          Object.freeze({
            ...initialGameState(id, state.raceDistanceId, state.trackId),
            settings: state.settings,
            player: state.player,
          }),
        );
      }),
    getSetup: requireSetup,
    getSetupOrNull: () => selectedSetup,
    getPedals: () => applied,
    setAssists: (value: Assists) => {
      assists = { ...value };
    },
    updateGarage: (value: PlayerProgression) =>
      exclusive(() => {
        if (!state.player || state.status !== "paused") throw new Error("Pause and select a profile first");
        if (state.player.pendingRace) throw new Error("Claim pending race reward first");
        const progression = parseProgression(value);
        assertLegacyOwnershipPreserved(state.player.progression, progression, availability);
        assertCupEdit(state.player.progression, progression);
        const id = chooseVehicle(progression, state.selectedVehicleId);
        input.clear();
        clock.reset();
        matchHost = null;
        publish(
          "vehicleSelected",
          Object.freeze({
            ...initialGameState(id, state.raceDistanceId, state.trackId),
            settings: state.settings,
            player: Object.freeze({ ...state.player, progression }),
          }),
        );
      }),
    /** Project an atomically committed race settlement without resetting live runoff. */
    applyClaimedRace: (id: string, raceId: string, player: PlayerProfile) =>
      exclusive(() => {
        if (!state.player || state.player.id !== id || player.id !== id ||
          state.player.pendingRace?.pass.id !== raceId || player.pendingRace ||
          !player.progression?.raceHistory.some(record => record.id === raceId))
          throw new Error("Race claim projection mismatch");
        publish("walletCommitted", Object.freeze({...state, player: Object.freeze({...player,name:state.player.name})}));
      }),
    // Internal projection of an already committed repository wallet, not a payment API.
    applyCommittedWallet: (id: string, credits: number, ledger: WalletLedger, garage?: PlayerProgression) =>
      exclusive(() => {
        if (!state.player || state.player.id !== id) throw new Error("Active profile identity mismatch");
        if (state.player.pendingRace) throw new Error("Claim pending race reward first");
        const validated = parseWalletLedger(ledger, validateBalance(credits));
        if (!validated) throw new Error("Missing committed ledger");
        const progression = garage && parseProgression(garage);
        const idToDrive = chooseVehicle(progression, state.selectedVehicleId);
        if (progression) {
          input.clear();
          clock.reset();
          matchHost = null;
        }
        publish(
          "walletCommitted",
          Object.freeze({
            ...(progression ? initialGameState(idToDrive, state.raceDistanceId, state.trackId) : state),
            settings: state.settings,
            player: Object.freeze({
              ...state.player,
              credits,
              ledger: validated,
              ...(progression ? { progression } : {}),
            }),
          }),
        );
      }),
    getProgress: (): SavedProgress =>
      Object.freeze({
        player: state.player,
        bindings: input.getSnapshot().bindings,
        settings: state.settings,
      }),
    restoreProgress: (value: unknown) =>
      exclusive(() => {
        const progress = parseProgress(value);
        clock.reset();
        input.setBindings(progress.bindings);
        publish(
          "progressRestored",
          Object.freeze({
            ...initialGameState(chooseVehicle(progress.player?.progression)),
            player: progress.player,
            settings: progress.settings,
          }),
        );
      }),
    updateSettings: (patch: Partial<GameSettings>) =>
      exclusive(() => {
        const settings = parseSettings({ ...state.settings, ...patch });
        if (JSON.stringify(settings) !== JSON.stringify(state.settings))
          publish("settingsChanged", Object.freeze({ ...state, settings }));
      }),
    resetSettings: () =>
      exclusive(() => {
        if (JSON.stringify(state.settings) !== JSON.stringify(defaultSettings))
          publish("settingsChanged", Object.freeze({ ...state, settings: defaultSettings }));
      }),
    createPlayer: (id: string, name: string) =>
      exclusive(() => {
        if (state.player) throw new Error("A player profile already exists in this session");
        const player = createPlayerProfile(id, name);
        publish("profileCreated", Object.freeze({ ...state, player }));
        return player;
      }),
    renamePlayer: (name: string) =>
      exclusive(() => {
        if (!state.player) throw new Error("Create a player profile first");
        const player = renamePlayer(state.player, name);
        if (player !== state.player) publish("profileRenamed", Object.freeze({ ...state, player }));
        return player;
      }),
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    on: <K extends keyof GameEvents>(type: K, listener: (event: GameEvents[K]) => void) =>
      bus.on(type, listener),
    start: () =>
      exclusive(() => {
        if (!canDrive() || state.burnout.phase !== "idle") return;
        if (state.status !== "running") input.clear();
        dispatch("start");
      }),
    pause: () =>
      exclusive(() => {
        const running = state.status === "running";
        const discardedMs = clock.discard();
        input.clear();
        if (state.aiMatch?.phase === "running") interruptMatch("pause");
        else if (isBurnoutOpen(state.burnout)) burnoutCommand("pause");
        else if (isStagingOpen(state.staging)) interruptStaging("pause");
        else if (state.raceHandoff.phase === "active") stopRaceHandoff("pause");
        else dispatch("pause");
        if (running || discardedMs > 0)
          bus.emit("clockInterrupted", Object.freeze({ reason: "pause", discardedMs, tick: state.tick }));
      }),
    reset: () =>
      exclusive(() => {
        clock.reset();
        input.clear();
        dispatch("reset");
      }),
    getClockStatus: () =>
      Object.freeze({ policy: catchUp, pendingSteps: clock.pendingSteps, pendingMs: clock.pendingMs }),
    discardFrameRemainder: () =>
      exclusive(() => {
        const discardedMs = clock.discard();
        input.clear();
        const wasRunning = state.status === "running";
        if (state.aiMatch?.phase === "running") interruptMatch("visibility");
        if (isBurnoutOpen(state.burnout)) burnoutCommand("visibility");
        if (isStagingOpen(state.staging)) interruptStaging("visibility");
        if (state.raceHandoff.phase === "active") stopRaceHandoff("visibility");
        if (state.status === "running" && isAnyRunoffActive(state.postRace,state.aiMatch?.postRace)) dispatch("pause");
        if (wasRunning || discardedMs > 0)
          bus.emit(
            "clockInterrupted",
            Object.freeze({ reason: "visibility", discardedMs, tick: state.tick }),
          );
      }),
    advance: (deltaMs: number) =>
      exclusive(() => {
        if (!Number.isFinite(deltaMs) || deltaMs < 0) throw new RangeError("Invalid frame delta");
        if (state.status !== "running")
          return {
            steps: 0,
            droppedMs: 0,
            alpha: 0,
            pendingSteps: clock.pendingSteps,
            pendingMs: clock.pendingMs,
          };
        if (
          (state.aiMatch?.phase === "running" ||
            isTreeWaiting(state.tree) ||
            isRaceHandoffOpen(state.raceHandoff)) &&
          (deltaMs > TREE_MAX_FRAME_MS || clock.pendingSteps > 0)
        ) {
          if (state.aiMatch?.phase === "running") interruptMatch("frameDelay");
          else if (state.raceHandoff.phase === "active") stopRaceHandoff("frameDelay");
          else interruptTree("frameDelay");
          return Object.freeze({ steps: 0, droppedMs: 0, alpha: 0, pendingSteps: 0, pendingMs: 0 });
        }
        const result = clock.advance(
          deltaMs,
          () => dispatch("tick"),
          () => state.status === "running",
        );
        if (state.aiMatch?.phase === "running" && result.pendingSteps > 0) interruptMatch("frameDelay");
        if (result.droppedMs > 0) bus.emit("timeDropped", Object.freeze({ droppedMs: result.droppedMs }));
        if (result.droppedMs > 0 && state.aiMatch?.phase === "running") interruptMatch("timeDropped");
        if (result.droppedMs > 0 && isBurnoutOpen(state.burnout)) burnoutCommand("timeDropped");
        if (result.droppedMs > 0 && isStagingOpen(state.staging)) interruptStaging("timeDropped");
        if (result.droppedMs > 0 && state.raceHandoff.phase === "active") stopRaceHandoff("timeDropped");
        if (
          // dispatch may change status inside the clock callback; read fresh after it.
          (state as GameState).status === "paused" &&
          state.aiMatch?.phase !== "running" &&
          state.burnout.phase !== "idle" &&
          !isBurnoutOpen(state.burnout) &&
          !isStagingOpen(state.staging) &&
          !isRaceHandoffOpen(state.raceHandoff)
        ) {
          clock.discard();
          return Object.freeze({ ...result, alpha: 0, pendingSteps: 0, pendingMs: 0 });
        }
        return result;
      }),
  };
}

export type GameRuntime = ReturnType<typeof createGameRuntime>;

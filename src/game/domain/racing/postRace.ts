import { RUNOFF_COAST_TICKS, RUNOFF_MAX_TICKS, extendRunoffLength } from "./runoff";

/** Presentation/motion lifecycle; the authoritative RaceState remains terminal at the beam. */
export type PostRacePhase = "finishCrossed" | "cinematic" | "deceleration" | "complete";
export type RunoffCompletion = "stopped" | "interrupted" | "timeout";
export interface RunoffObservation {
  readonly atRest: boolean;
  readonly travelM: number;
  readonly remainingM: number;
}
export type PostRaceState = Readonly<{ phase: "idle" }> | Readonly<{
  phase: PostRacePhase;
  finishTick: number;
  resultsReady: boolean;
  runoffLengthM: number;
  completionReason: RunoffCompletion | null;
}>;
export const idlePostRace: PostRaceState = Object.freeze({ phase: "idle" });

/** Only actual rest (or an explicitly identified interruption/fault guard) completes motion.
 * Results availability remains independent of the player's shutdown area. */
export function synchronizePostRace(previous: PostRaceState, finishTick: number | null,
    tick: number, matchPending: boolean, observation: RunoffObservation, interrupted = false): PostRaceState {
  if (finishTick === null) return idlePostRace;
  if (!Number.isSafeInteger(finishTick) || !Number.isSafeInteger(tick) || finishTick < 0 || tick < finishTick)
    throw new RangeError("Invalid post-race tick");
  if (previous.phase !== "idle" && previous.finishTick !== finishTick)
    throw new Error("Reset the post-race lifecycle before a new finish");
  const age = tick - finishTick;
  const prior = previous.phase === "idle" ? null : previous;
  const completionReason = prior?.completionReason ?? (interrupted ? "interrupted" :
    age > 0 && observation.atRest ? "stopped" : age >= RUNOFF_MAX_TICKS ? "timeout" : null);
  const phase: PostRacePhase = completionReason ? "complete" :
    age === 0 ? "finishCrossed" : age < RUNOFF_COAST_TICKS ? "cinematic" : "deceleration";
  const resultsReady = !matchPending;
  const runoffLengthM = prior?.phase === "complete" ? prior.runoffLengthM :
    extendRunoffLength(prior?.runoffLengthM ?? 100, observation.travelM, observation.remainingM);
  if (prior && prior.phase === phase && prior.resultsReady === resultsReady &&
      prior.runoffLengthM === runoffLengthM && prior.completionReason === completionReason) return previous;
  return Object.freeze({ phase, finishTick, resultsReady, runoffLengthM, completionReason });
}
export function isPostRaceMotionActive(state: PostRaceState): boolean {
  return state.phase !== "idle" && state.phase !== "complete";
}
export function arePostRaceResultsReady(state: PostRaceState): boolean {
  return state.phase !== "idle" && state.resultsReady;
}
/** Legacy full-screen slip replaces the canvas; FL05 can use resultsReady independently. */
export function canPresentPostRaceSlip(state: PostRaceState): boolean {
  return state.phase === "complete" && state.resultsReady;
}

/** Interrupt only the presentation/motion lifecycle, never its authoritative result. */
export function interruptPostRace(state: PostRaceState): PostRaceState {
  if (state.phase === "idle" || state.phase === "complete") return state;
  return Object.freeze({...state,phase:"complete",completionReason:"interrupted"});
}
export function isAnyRunoffActive(player: PostRaceState, opponent?: PostRaceState): boolean {
  return isPostRaceMotionActive(player) || (!!opponent && isPostRaceMotionActive(opponent));
}

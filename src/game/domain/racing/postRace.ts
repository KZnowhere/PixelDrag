/** Presentation/motion lifecycle; the authoritative RaceState remains terminal at the beam. */
export const FINISH_COAST_TICKS = 60;
const CINEMATIC_TICKS = 30;
export type PostRacePhase = "finishCrossed" | "cinematic" | "deceleration" | "complete";
export type PostRaceState = Readonly<{ phase: "idle" }> | Readonly<{
  phase: PostRacePhase;
  finishTick: number;
  resultsReady: boolean;
}>;
export const idlePostRace: PostRaceState = Object.freeze({ phase: "idle" });

/** The 60-tick FL01 compatibility coast is retained. Deceleration is a lifecycle
 * marker only until FL03 supplies the physical runoff policy. A match may still
 * be running after the player's motion ends, or be resolved before it ends. */
export function synchronizePostRace(previous: PostRaceState, finishTick: number | null,
    tick: number, matchPending: boolean, interrupted = false): PostRaceState {
  if (finishTick === null) return idlePostRace;
  if (!Number.isSafeInteger(finishTick) || !Number.isSafeInteger(tick) || finishTick < 0 || tick < finishTick)
    throw new RangeError("Invalid post-race tick");
  if (previous.phase !== "idle" && previous.finishTick !== finishTick)
    throw new Error("Reset the post-race lifecycle before a new finish");
  const age = tick - finishTick;
  const phase: PostRacePhase = interrupted || previous.phase === "complete" || age >= FINISH_COAST_TICKS
    ? "complete" : age === 0 ? "finishCrossed" : age < CINEMATIC_TICKS ? "cinematic" : "deceleration";
  const resultsReady = !matchPending;
  if (previous.phase !== "idle" && previous.phase === phase && previous.resultsReady === resultsReady)
    return previous;
  return Object.freeze({ phase, finishTick, resultsReady });
}
export function isPostRaceMotionActive(state: PostRaceState): boolean {
  return state.phase !== "idle" && state.phase !== "complete";
}
export function arePostRaceResultsReady(state: PostRaceState): boolean {
  return state.phase !== "idle" && state.resultsReady;
}
/** Legacy full-screen slip replaces the canvas, so defer it until motion ends.
 * The future FL05 overlay may use resultsReady independently. */
export function canPresentPostRaceSlip(state: PostRaceState): boolean {
  return state.phase === "complete" && state.resultsReady;
}

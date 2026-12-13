import type { HandoffReason, RaceHandoff, RaceStart } from "../burnout/raceHandoff";
import type { Motion } from "../physics/longitudinal";
import { DEFAULT_RACE_DISTANCE, resolveRaceDistance, raceDistanceFinish, RACE_LIMIT_MS, type RaceDistanceId, type RaceFinish } from "./distances";

/**
 * R01 owns the race lifecycle, not the vehicle simulation or the starting tree.
 * Terminal states stay immutable until an explicit runtime reset/selection/restore.
 * R03 locks a selected distance at launch; all distances use one finish detector.
 */
export type RaceState =
  | Readonly<{ phase: "idle" }>
  | Readonly<{ phase: "awaitingLaunch"; distanceId: RaceDistanceId }>
  | Readonly<{ phase: "racing"; distanceId: RaceDistanceId; start: RaceStart }>
  | Readonly<{ phase: "finished"; distanceId: RaceDistanceId; start: RaceStart; finish: RaceFinish }>
  | Readonly<{ phase: "invalid"; reason: HandoffReason; reactionMs: number | null }>
  | Readonly<{ phase: "aborted"; distanceId: RaceDistanceId; start: RaceStart; reason: HandoffReason }>;

export const idleRace: RaceState = Object.freeze({ phase: "idle" });

/** Consume only transitions from the authoritative B08 handoff. No new physics steps. */
export function synchronizeRace(race: RaceState, handoff: RaceHandoff, selectedDistance: RaceDistanceId = DEFAULT_RACE_DISTANCE): RaceState {
  switch (race.phase) {
    case "idle":
      if (handoff.phase !== "awaitingLaunch") return race;
      resolveRaceDistance(selectedDistance);
      return Object.freeze({ phase: "awaitingLaunch", distanceId: selectedDistance });
    case "awaitingLaunch":
      if (handoff.phase === "active") return Object.freeze({ phase: "racing", distanceId: race.distanceId, start: handoff.start });
      if (handoff.phase === "invalid") return Object.freeze({ phase: "invalid", reason: handoff.reason, reactionMs: handoff.reactionMs });
      return race;
    case "racing":
      if (handoff.phase === "stopped" && handoff.start === race.start)
        return Object.freeze({ phase: "aborted", distanceId: race.distanceId, start: race.start, reason: handoff.reason });
      return race;
    case "finished":
    case "invalid":
    case "aborted":
      return race;
  }
}

/** Only called on ticks following the B08 handoff. The vehicle is stepped by the runtime. */
export function advanceRaceDistance(race: RaceState, before: Motion, after: Motion,
    beforeMs: number, afterMs: number, tick: number): RaceState {
  if (race.phase !== "racing" || tick <= race.start.snapshotTick) return race;
  const finish = raceDistanceFinish(race.distanceId, race.start, before, after, beforeMs, afterMs, tick);
  if (finish && finish.etMs <= RACE_LIMIT_MS)
    return Object.freeze({ phase: "finished", distanceId: race.distanceId, start: race.start, finish });
  if (afterMs - race.start.departureElapsedMs >= RACE_LIMIT_MS)
    return Object.freeze({ phase: "aborted", distanceId: race.distanceId, start: race.start, reason: "raceTimeout" });
  return race;
}

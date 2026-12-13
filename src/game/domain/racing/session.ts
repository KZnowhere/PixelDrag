import type { HandoffReason, RaceHandoff, RaceStart } from "../burnout/raceHandoff";
import { DEFAULT_TRACK_ID, resolveTrack, type TrackId } from "./tracks";
import type { Motion } from "../physics/longitudinal";
import { DEFAULT_RACE_DISTANCE, resolveRaceDistance, raceDistanceFinish, RACE_LIMIT_MS, type RaceDistanceId, type RaceFinish } from "./distances";

/**
 * R01 owns the race lifecycle, not the vehicle simulation or the starting tree.
 * Terminal states stay immutable until an explicit runtime reset/selection/restore.
 * R03 locks a selected distance at launch; all distances use one finish detector.
 */
export type RaceState =
  | Readonly<{ phase: "idle" }>
  | Readonly<{ phase: "awaitingLaunch"; distanceId: RaceDistanceId; trackId: TrackId }>
  | Readonly<{ phase: "racing"; distanceId: RaceDistanceId; trackId: TrackId; start: RaceStart }>
  | Readonly<{ phase: "finished"; distanceId: RaceDistanceId; trackId: TrackId; start: RaceStart; finish: RaceFinish }>
  | Readonly<{ phase: "invalid"; trackId: TrackId; distanceId: RaceDistanceId; reason: HandoffReason; reactionMs: number | null }>
  | Readonly<{ phase: "aborted"; distanceId: RaceDistanceId; trackId: TrackId; start: RaceStart; reason: HandoffReason }>;

export const idleRace: RaceState = Object.freeze({ phase: "idle" });

/** Consume only transitions from the authoritative B08 handoff. No new physics steps. */
export function synchronizeRace(race: RaceState, handoff: RaceHandoff, selectedDistance: RaceDistanceId = DEFAULT_RACE_DISTANCE, selectedTrack: TrackId = DEFAULT_TRACK_ID): RaceState {
  switch (race.phase) {
    case "idle":
      if (handoff.phase !== "awaitingLaunch") return race;
      resolveRaceDistance(selectedDistance);
      resolveTrack(selectedTrack);
      return Object.freeze({ phase: "awaitingLaunch", distanceId: selectedDistance, trackId: selectedTrack });
    case "awaitingLaunch":
      if (handoff.phase === "active") return Object.freeze({ phase: "racing", distanceId: race.distanceId, trackId: race.trackId, start: handoff.start });
      if (handoff.phase === "invalid") return Object.freeze({ phase: "invalid", trackId: race.trackId, distanceId: race.distanceId, reason: handoff.reason, reactionMs: handoff.reactionMs });
      return race;
    case "racing":
      if (handoff.phase === "stopped" && handoff.start === race.start)
        return Object.freeze({ phase: "aborted", distanceId: race.distanceId, trackId: race.trackId, start: race.start, reason: handoff.reason });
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
    return Object.freeze({ phase: "finished", distanceId: race.distanceId, trackId: race.trackId, start: race.start, finish });
  if (afterMs - race.start.departureElapsedMs >= RACE_LIMIT_MS)
    return Object.freeze({ phase: "aborted", distanceId: race.distanceId, trackId: race.trackId, start: race.start, reason: "raceTimeout" });
  return race;
}

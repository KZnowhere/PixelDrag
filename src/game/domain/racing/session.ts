import type { HandoffReason, RaceHandoff, RaceStart } from "../burnout/raceHandoff";
import type { Motion } from "../physics/longitudinal";
import { quarterMileFinish, QUARTER_MILE_LIMIT_MS, type QuarterMileFinish } from "./quarterMile";

/**
 * R01 owns the race lifecycle, not the vehicle simulation or the starting tree.
 * Terminal states stay immutable until an explicit runtime reset/selection/restore.
 * R02 adds the physical quarter-mile finish; no fabricated completion.
 */
export type RaceState =
  | Readonly<{ phase: "idle" }>
  | Readonly<{ phase: "awaitingLaunch" }>
  | Readonly<{ phase: "racing"; start: RaceStart }>
  | Readonly<{ phase: "finished"; start: RaceStart; finish: QuarterMileFinish }>
  | Readonly<{ phase: "invalid"; reason: HandoffReason; reactionMs: number | null }>
  | Readonly<{ phase: "aborted"; start: RaceStart; reason: HandoffReason }>;

export const idleRace: RaceState = Object.freeze({ phase: "idle" });

/** Consume only transitions from the authoritative B08 handoff. No new physics steps. */
export function synchronizeRace(race: RaceState, handoff: RaceHandoff): RaceState {
  switch (race.phase) {
    case "idle":
      return handoff.phase === "awaitingLaunch" ? Object.freeze({ phase: "awaitingLaunch" }) : race;
    case "awaitingLaunch":
      if (handoff.phase === "active") return Object.freeze({ phase: "racing", start: handoff.start });
      if (handoff.phase === "invalid") return Object.freeze({ phase: "invalid", reason: handoff.reason, reactionMs: handoff.reactionMs });
      return race;
    case "racing":
      if (handoff.phase === "stopped" && handoff.start === race.start)
        return Object.freeze({ phase: "aborted", start: race.start, reason: handoff.reason });
      return race;
    case "finished":
    case "invalid":
    case "aborted":
      return race;
  }
}

/** Only called on ticks following the B08 handoff. The vehicle is stepped by the runtime. */
export function advanceQuarterMile(race: RaceState, before: Motion, after: Motion,
    beforeMs: number, afterMs: number, tick: number): RaceState {
  if (race.phase !== "racing" || tick <= race.start.snapshotTick) return race;
  const finish = quarterMileFinish(race.start, before, after, beforeMs, afterMs, tick);
  if (finish && finish.etMs <= QUARTER_MILE_LIMIT_MS)
    return Object.freeze({ phase: "finished", start: race.start, finish });
  if (afterMs - race.start.departureElapsedMs >= QUARTER_MILE_LIMIT_MS)
    return Object.freeze({ phase: "aborted", start: race.start, reason: "raceTimeout" });
  return race;
}

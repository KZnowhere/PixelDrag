import type { HandoffReason, RaceHandoff, RaceStart } from "../burnout/raceHandoff";

/**
 * R01 owns the race lifecycle, not the vehicle simulation or the starting tree.
 * Terminal states stay immutable until an explicit runtime reset/selection/restore.
 * Finish detection is introduced in R02; no fabricated completion in R01.
 */
export type RaceState =
  | Readonly<{ phase: "idle" }>
  | Readonly<{ phase: "awaitingLaunch" }>
  | Readonly<{ phase: "racing"; start: RaceStart }>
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
    case "invalid":
    case "aborted":
      return race;
  }
}

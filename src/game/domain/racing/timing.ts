import type { RaceStart } from "../burnout/raceHandoff";
import type { Motion } from "../physics/longitudinal";
import { forwardBeamCrossing } from "./beam";
import { raceDistances, resolveRaceDistance, type RaceDistanceId, type RaceFinish } from "./distances";

export const TRAP_LENGTH_M = 20.1168; // 66 ft; prototype convention for all mile-fraction beams
export const checkpoints = Object.freeze([
  { id: "60ft", label: "60 ft", distanceM: 18.288, trap: false },
  { id: "330ft", label: "330 ft", distanceM: 100.584, trap: false },
  { id: "eighth", label: "1/8 mile", distanceM: 201.168, trap: true },
  { id: "1000ft", label: "1,000 ft", distanceM: 304.8, trap: false },
  { id: "quarter", label: "1/4 mile", distanceM: raceDistances.quarter, trap: true },
  { id: "half", label: "1/2 mile", distanceM: raceDistances.half, trap: true },
  { id: "mile", label: "1 mile", distanceM: raceDistances.mile, trap: true },
].map(c => Object.freeze(c)));
export function applicableCheckpoints(id: RaceDistanceId) {
  return checkpoints.filter(c => c.distanceM <= resolveRaceDistance(id));
}

export interface CheckpointSplit {
  readonly id: string;
  readonly distanceM: number;
  readonly etMs: number;
  readonly crossingSpeedMps: number;
  readonly trapSpeedMps: number | null;
}
export interface RaceTiming {
  readonly lastTick: number;
  readonly reactionMs: number;
  readonly elapsedMs: number;
  readonly totalMs: number;
  readonly splits: readonly CheckpointSplit[];
  /** First forward entry per measured speed zone; bounded by the fixed registry. */
  readonly trapEntriesMs: Readonly<Record<string, number>>;
}
export interface TimedRaceFinish extends RaceFinish {
  readonly reactionMs: number;
  readonly totalMs: number;
  readonly finishSpeedMps: number;
  readonly trapSpeedMps: number | null;
  readonly splits: readonly CheckpointSplit[];
}
export function beginRaceTiming(start: RaceStart): RaceTiming {
  const elapsedMs = Math.max(0, start.snapshotElapsedMs - start.departureElapsedMs);
  return Object.freeze({ lastTick: start.snapshotTick, reactionMs: start.reactionMs,
    elapsedMs, totalMs: start.reactionMs + elapsedMs, splits: Object.freeze([]), trapEntriesMs: Object.freeze({}) });
}

/** Only processes post-handoff ticks. Records first forward crossings, even when several
 * beams are crossed in one segment. Missing entry data yields null, never guessed speed.
 * A reversal/delay inside a trap zone contributes to its elapsed time. */
export function advanceRaceTiming(timing: RaceTiming, id: RaceDistanceId, start: RaceStart,
    before: Motion, after: Motion, beforeMs: number, afterMs: number, tick: number, cutoffMs: number): RaceTiming {
  if (tick <= timing.lastTick) return timing;
  if (!Number.isSafeInteger(tick) || !Number.isFinite(cutoffMs) || cutoffMs < beforeMs || cutoffMs > afterMs
      || beforeMs < start.departureElapsedMs + timing.elapsedMs - 1e-6) throw new RangeError("Invalid race timing update");
  let splits = timing.splits;
  let entries = timing.trapEntriesMs;
  for (const checkpoint of applicableCheckpoints(id)) {
    if (splits.some(s => s.id === checkpoint.id)) continue;
    const beam = start.startBeamM + checkpoint.distanceM;
    if (checkpoint.trap && entries[checkpoint.id] === undefined) {
      const entry = forwardBeamCrossing(before, after, beforeMs, afterMs, beam - TRAP_LENGTH_M);
      if (entry && entry.elapsedMs <= cutoffMs)
        entries = Object.freeze({ ...entries, [checkpoint.id]: entry.elapsedMs });
    }
    const crossing = forwardBeamCrossing(before, after, beforeMs, afterMs, beam);
    if (!crossing || crossing.elapsedMs > cutoffMs) continue;
    const entryMs = entries[checkpoint.id];
    const durationMs = entryMs === undefined ? 0 : crossing.elapsedMs - entryMs;
    splits = Object.freeze([...splits, Object.freeze({ id: checkpoint.id, distanceM: checkpoint.distanceM,
      etMs: crossing.elapsedMs - start.departureElapsedMs, crossingSpeedMps: crossing.speedMps,
      trapSpeedMps: checkpoint.trap && durationMs > 0 ? TRAP_LENGTH_M * 1000 / durationMs : null })]);
  }
  const elapsedMs = cutoffMs - start.departureElapsedMs;
  return Object.freeze({ lastTick: tick, reactionMs: timing.reactionMs, elapsedMs,
    totalMs: timing.reactionMs + elapsedMs, splits, trapEntriesMs: entries });
}

export function completeRaceTiming(finish: RaceFinish, timing: RaceTiming): TimedRaceFinish {
  const split = timing.splits.find(s => s.distanceM === finish.distanceM);
  if (!split || Math.abs(split.etMs - finish.etMs) > 1e-6) throw new Error("Finish timing must match its checkpoint");
  return Object.freeze({ ...finish, reactionMs: timing.reactionMs, totalMs: timing.reactionMs + finish.etMs,
    finishSpeedMps: split.crossingSpeedMps, trapSpeedMps: split.trapSpeedMps, splits: timing.splits });
}

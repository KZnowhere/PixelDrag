import type { Motion } from "../physics/longitudinal";
import type { RaceStart } from "../burnout/raceHandoff";

export const QUARTER_MILE_M = 402.336;
export const QUARTER_MILE_LIMIT_MS = 180_000;

export interface QuarterMileFinish {
  readonly distanceM: typeof QUARTER_MILE_M;
  readonly finishBeamM: number;
  readonly crossingElapsedMs: number;
  readonly etMs: number;
  readonly snapshotTick: number;
}

/** The start beam is the physical departure beam, not the parked or burnout origin. */
export function quarterMileProgress(start: RaceStart, motion: Motion): number {
  return Math.min(QUARTER_MILE_M, Math.max(0, motion.distanceM - start.startBeamM));
}

/** Interpolate first forward crossing on the shared simulation timeline.
 * Do not rewind or snap the physical vehicle, and do not count the launch tick twice.
 */
export function quarterMileFinish(start: RaceStart, before: Motion, after: Motion,
    beforeMs: number, afterMs: number, tick: number): QuarterMileFinish | null {
  if (tick <= start.snapshotTick) return null;
  if (![before.distanceM, after.distanceM, beforeMs, afterMs].every(Number.isFinite)
      || afterMs <= beforeMs || beforeMs < start.snapshotElapsedMs - 1e-6
      || !Number.isSafeInteger(tick)) throw new RangeError("Invalid quarter-mile timing segment");
  const finishBeamM = start.startBeamM + QUARTER_MILE_M;
  if (!(before.distanceM < finishBeamM && after.distanceM >= finishBeamM)) return null;
  const fraction = (finishBeamM - before.distanceM) / (after.distanceM - before.distanceM);
  const crossingElapsedMs = beforeMs + fraction * (afterMs - beforeMs);
  return Object.freeze({ distanceM: QUARTER_MILE_M, finishBeamM, crossingElapsedMs,
    etMs: crossingElapsedMs - start.departureElapsedMs, snapshotTick: tick });
}

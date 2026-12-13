import type { Motion } from "../physics/longitudinal";
import type { RaceStart } from "../burnout/raceHandoff";

export const raceDistances = Object.freeze({ quarter: 402.336, half: 804.672, mile: 1609.344 } as const);
export type RaceDistanceId = keyof typeof raceDistances;
export const DEFAULT_RACE_DISTANCE: RaceDistanceId = "quarter";
export const RACE_LIMIT_MS = 180_000;
export const raceDistanceLabels: Readonly<Record<RaceDistanceId, string>> = Object.freeze({quarter:"Quarter mile",half:"Half mile",mile:"One mile"});
export function resolveRaceDistance<D extends RaceDistanceId>(id: D): (typeof raceDistances)[D] {
  if (!Object.prototype.hasOwnProperty.call(raceDistances, id)) throw new RangeError("Unknown race distance");
  return raceDistances[id];
}

export interface RaceFinish<D extends RaceDistanceId = RaceDistanceId> {
  readonly distanceM: (typeof raceDistances)[D];
  readonly finishBeamM: number;
  readonly crossingElapsedMs: number;
  readonly etMs: number;
  readonly snapshotTick: number;
}

/** The start beam is the physical departure beam, not the parked or burnout origin. */
export function raceDistanceProgress(id: RaceDistanceId, start: RaceStart, motion: Motion): number {
  return Math.min(resolveRaceDistance(id), Math.max(0, motion.distanceM - start.startBeamM));
}

/** Interpolate first forward crossing on the shared simulation timeline.
 * Do not rewind or snap the physical vehicle, and do not count the launch tick twice.
 */
export function raceDistanceFinish<D extends RaceDistanceId>(id: D, start: RaceStart, before: Motion, after: Motion,
    beforeMs: number, afterMs: number, tick: number): RaceFinish<D> | null {
  const distanceM = resolveRaceDistance(id);
  if (tick <= start.snapshotTick) return null;
  if (![before.distanceM, after.distanceM, beforeMs, afterMs].every(Number.isFinite)
      || afterMs <= beforeMs || beforeMs < start.snapshotElapsedMs - 1e-6
      || !Number.isSafeInteger(tick)) throw new RangeError("Invalid race timing segment");
  const finishBeamM = start.startBeamM + distanceM;
  if (!(before.distanceM < finishBeamM && after.distanceM >= finishBeamM)) return null;
  const fraction = (finishBeamM - before.distanceM) / (after.distanceM - before.distanceM);
  const crossingElapsedMs = beforeMs + fraction * (afterMs - beforeMs);
  return Object.freeze({ distanceM, finishBeamM, crossingElapsedMs,
    etMs: crossingElapsedMs - start.departureElapsedMs, snapshotTick: tick });
}

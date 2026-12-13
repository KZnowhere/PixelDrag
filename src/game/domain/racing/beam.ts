import type { Motion } from "../physics/longitudinal";

export interface BeamCrossing {
  readonly elapsedMs: number;
  readonly speedMps: number;
}

/** One interpolation rule for finish, checkpoints and trap entry beams. */
export function forwardBeamCrossing(before: Motion, after: Motion, beforeMs: number, afterMs: number, beamM: number): BeamCrossing | null {
  if (![before.distanceM, after.distanceM, before.speedMps, after.speedMps, beforeMs, afterMs, beamM].every(Number.isFinite)
      || afterMs <= beforeMs) throw new RangeError("Invalid beam timing segment");
  if (!(before.distanceM < beamM && after.distanceM >= beamM)) return null;
  const fraction = (beamM - before.distanceM) / (after.distanceM - before.distanceM);
  return Object.freeze({ elapsedMs: beforeMs + fraction * (afterMs - beforeMs),
    speedMps: before.speedMps + fraction * (after.speedMps - before.speedMps) });
}

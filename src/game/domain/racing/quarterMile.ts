import type { Motion } from "../physics/longitudinal";
import type { RaceStart } from "../burnout/raceHandoff";
import { raceDistances, RACE_LIMIT_MS, raceDistanceProgress, raceDistanceFinish, type RaceFinish } from "./distances";

// R02 compatibility surface: all calculations delegate to the shared R03 detector.
export const QUARTER_MILE_M = raceDistances.quarter;
export const QUARTER_MILE_LIMIT_MS = RACE_LIMIT_MS;
export type QuarterMileFinish = RaceFinish<"quarter">;
export function quarterMileProgress(start: RaceStart, motion: Motion) {
  return raceDistanceProgress("quarter", start, motion);
}
export function quarterMileFinish(start: RaceStart, before: Motion, after: Motion,
    beforeMs: number, afterMs: number, tick: number): QuarterMileFinish | null {
  return raceDistanceFinish("quarter", start, before, after, beforeMs, afterMs, tick);
}

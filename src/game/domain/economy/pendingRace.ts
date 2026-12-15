import type { RaceRecord } from "../progression";
import type { EventRules } from "./settlement";
import type { MatchOutcome } from "../ai/matchResult";
import { resolveDifficulty, type DifficultyLevel } from "../ai/difficulty";
import { resolveRaceDistance, type RaceDistanceId } from "../racing/distances";
import { resolveTrack, type TrackId } from "../racing/tracks";
import { packageVehicleRegistry } from "../vehicles/catalog";
import { isRetiredPrototypeId } from "../vehicles/retiredIds";

export interface PendingRace {
  readonly playerId: string;
  readonly pass: RaceRecord;
  readonly outcome: Exclude<MatchOutcome, "noContest">;
  readonly rules: EventRules;
}
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid pending race");
  return value as Record<string, unknown>;
};
const id = (value: unknown): string => {
  if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(value)) throw new Error("Invalid pending race ID");
  return value;
};
const metric = (value: unknown): number => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw new Error("Invalid pending race metric");
  return value;
};
/** Persist only the authoritative input to settlement, never a caller-supplied credit amount. */
export function parsePendingRace(value: unknown, playerId: string): PendingRace | undefined {
  if (value === undefined) return undefined;
  const raw = object(value), p = object(raw.pass), r = object(raw.rules);
  if (raw.playerId !== playerId) throw new Error("Pending race profile mismatch");
  if (raw.outcome !== "player" && raw.outcome !== "opponent" && raw.outcome !== "tie") throw new Error("Invalid pending race outcome");
  const distanceId = id(p.distanceId) as RaceDistanceId, trackId = id(p.trackId) as TrackId;
  resolveRaceDistance(distanceId); resolveTrack(trackId);
  const vehicleId = id(p.vehicleId);
  if (!isRetiredPrototypeId(vehicleId)) packageVehicleRegistry.getVehicle(vehicleId);
  const difficulty = r.difficulty as DifficultyLevel; resolveDifficulty(difficulty);
  const completedAt = p.completedAt;
  if (typeof completedAt !== "string" || !Number.isFinite(Date.parse(completedAt)) || new Date(completedAt).toISOString() !== completedAt)
    throw new Error("Invalid pending race timestamp");
  const etMs = metric(p.etMs);
  if (etMs <= 0) throw new Error("Invalid pending race ET");
  const rival = r.rival === undefined ? undefined : id(r.rival);
  const cupId = r.cupId === undefined ? undefined : id(r.cupId);
  const round = r.round;
  if (cupId ? rival !== undefined || (round !== 0 && round !== 1 && round !== 2) : round !== undefined)
    throw new Error("Invalid pending race event");
  return Object.freeze({ playerId, outcome: raw.outcome,
    pass: Object.freeze({ id: id(p.id), completedAt, vehicleId, trackId, distanceId,
      rtMs: metric(p.rtMs), etMs, trapMps: metric(p.trapMps) }),
    rules: Object.freeze({ difficulty, ...(rival === undefined ? {} : {rival}),
      ...(cupId === undefined ? {} : {cupId, round: round as number}) }) });
}

export function hasSettledRace(player: {progression?: {raceHistory: readonly RaceRecord[]}; ledger?: {entries: readonly {kind:string;reference:string}[]}}, raceId: string) {
  return !!player.progression?.raceHistory.some(r => r.id === raceId) ||
    !!player.ledger?.entries.some(e => e.kind === "raceReward" && e.reference === raceId);
}

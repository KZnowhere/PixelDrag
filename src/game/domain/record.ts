import type { PlayerProfile } from "./player";
import { parseProgression, type RaceRecord } from "./progression";
import type { MatchOutcome } from "./ai/matchResult";
import { resolveRaceDistance } from "./racing/distances";
export function recordFinish(player: PlayerProfile, record: RaceRecord, outcome: MatchOutcome | null) {
  const p = parseProgression(player.progression),
    stats = player.stats;
  if (p.raceHistory.some((r) => r.id === record.id)) return player;
  const best = stats.bestQuarterMileMs;
  const bestQuarterMileMs = record.distanceId === "quarter" ? Math.min(best ?? Infinity, record.etMs) : best;
  return Object.freeze({
    ...player,
    progression: parseProgression({ ...p, raceHistory: [record, ...p.raceHistory].slice(0, 1000) }),
    stats: Object.freeze({
      ...stats,
      racesCompleted: stats.racesCompleted + 1,
      wins: stats.wins + Number(outcome === "player"),
      losses: stats.losses + Number(outcome === "opponent"),
      totalDistanceM: stats.totalDistanceM + resolveRaceDistance(record.distanceId),
      bestQuarterMileMs,
    }),
  });
}

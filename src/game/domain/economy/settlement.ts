import { parsePendingRace } from "./pendingRace";
import { isRetiredPrototypeId } from "../vehicles/retiredIds";
import type { PlayerProfile } from "../player";
import { recordFinish } from "../record";
import { parseProgression, type RaceRecord } from "../progression";
import { available, beaten, recordRivalVictory, rivalUnlocked, rivalById } from "../career";
import { cupById, advanceCup } from "../cup";
import { completeGoals } from "../goals";
import { resolveDifficulty, type DifficultyLevel } from "../ai/difficulty";
import type { MatchOutcome } from "../ai/matchResult";
import type { RaceDistanceId } from "../racing/distances";
import { planTransaction, sameWallet, MAX_LEDGER_ENTRIES } from "./ledger";
import { playableCatalog } from "../vehicles/availability";
import { projectVehicleOwnership } from "../vehicles/legacyOwnership";

const distanceFactor = { quarter: 1, half: 1.5, mile: 2 };
export function victoryPay(level: DifficultyLevel, distance: RaceDistanceId) {
  return Math.round(250 * Math.sqrt(resolveDifficulty(level).rewardMultiplier) * distanceFactor[distance]);
}
export interface EventRules {
  difficulty: DifficultyLevel;
  rival?: string;
  cupId?: string;
  round?: number;
}
export function settleFinish(
  player: PlayerProfile,
  pass: RaceRecord,
  outcome: MatchOutcome | null,
  rules?: EventRules,
  availability = playableCatalog,
): PlayerProfile {
  return settle(player, pass, outcome, rules, availability, false);
}

// Only the durable claim path may finish an already recorded event on archived equipment.
// It cannot select a chassis or supply a new result. Live admission still requires a release.
export function claimPersistedRace(player: PlayerProfile, availability = playableCatalog) {
  const pending = parsePendingRace(player.pendingRace, player.id);
  if (!pending) throw Error("Missing pending race");
  const unclaimed = {...player};
  delete unclaimed.pendingRace;
  const {pass, rules, outcome} = pending;
  const archived = isRetiredPrototypeId(pass.vehicleId) ||
    !!player.progression?.bracket?.field.some(o => isRetiredPrototypeId(o.vehicle));
  return settle(unclaimed, pass, outcome, rules, availability, archived);
}

function settle(player: PlayerProfile, pass: RaceRecord, outcome: MatchOutcome | null,
  rules: EventRules | undefined, availability: typeof playableCatalog, archived: boolean): PlayerProfile {
  const before = parseProgression(player.progression);
  if (
    before.raceHistory.some((r) => r.id === pass.id) ||
    player.ledger?.entries.some((e) => e.kind === "raceReward" && e.reference === pass.id)
  )
    return player;
  if (!rules || !outcome || outcome === "noContest") return recordFinish(player, pass, outcome);
  if (!archived || !isRetiredPrototypeId(pass.vehicleId)) availability.require(pass.vehicleId);
  if (!before.vehicles.some(v => v.configuration.vehicleId === pass.vehicleId) ||
      (!archived && projectVehicleOwnership(before, availability).blockedEvent)) throw Error("Unavailable race vehicle or event");
  const { difficulty, cupId, round, rival } = rules;
  const won = outcome === "player";
  const record: RaceRecord = { ...pass, difficulty, cupId, round, rival, won };
  const updated = recordFinish(player, record, outcome);
  let p = parseProgression(updated.progression);
  let base = won ? victoryPay(difficulty, pass.distanceId) : 0;
  let prize = 0;
  const b = before.bracket;
  if (b || cupId) {
    if (
      !b ||
      b.id !== cupId ||
      b.round !== round ||
      rival ||
      b.opponents[b.round].difficulty !== difficulty ||
      pass.trackId !== "professional" ||
      pass.distanceId !== "quarter" ||
      before.vehicles.find((v) => v.id === b.owner)?.configuration.vehicleId !== pass.vehicleId
    )
      throw Error("Mismatched event");
    base = 0;
    if (won && round === 2) prize = cupById(b.cup).prize;
    if (outcome !== "tie") p = advanceCup(p, won);
  }
  if (rival) {
    const r = rivalById(rival);
    if (!(archived ? rivalUnlocked(before, r) : available(before, r, availability))) throw Error("Rival unavailable");
    if (difficulty !== r.difficulty || pass.distanceId !== r.distance || pass.trackId !== "professional")
      throw Error("Mismatched career event");
    if (won) {
      if (!beaten(p, r)) prize = r.bonus;
      p = recordRivalVictory(p, r);
    }
  }
  const goals = completeGoals(p, record, updated.stats.wins, availability);
  const reward = base + prize + goals.bonus;
  const xp = won ? 50 * difficulty : 15;
  const full =
    reward > 0 &&
    ((player.ledger?.entries.length ?? 0) >= MAX_LEDGER_ENTRIES ||
      !Number.isSafeInteger(player.credits + reward));
  const plan =
    reward && !full
      ? planTransaction(
          player.credits,
          player.ledger,
          { id: "win-" + pass.id, reference: pass.id, kind: "raceReward", amount: reward },
          pass.completedAt,
        )
      : undefined;
  const result = {
    ...record,
    xp,
    reward: plan?.receipt.amount ?? 0,
    prize,
    bonus: goals.bonus,
    ...(full ? { unpaid: true } : {}),
  };
  const progression = parseProgression({
    ...goals.progression,
    reputation: p.reputation + (won ? difficulty * 10 : 0),
    raceHistory: [result, ...p.raceHistory.slice(1)],
  });
  return Object.freeze({
    ...updated,
    progression,
    xp: player.xp + xp,
    level: Math.max(player.level, 1 + Math.floor((player.xp + xp) / 500)),
    ...(plan ? { credits: plan.balance, ledger: plan.ledger } : {}),
  });
}

// Recompute live awards from the persisted state. Import and restore never call this path.
export function verifyRaceWallet(before: PlayerProfile, after: PlayerProfile, availability = playableCatalog) {
  const count = after.stats.racesCompleted - before.stats.racesCompleted;
  const records = after.progression?.raceHistory.slice(0, count).reverse() ?? [];
  if (count < 1 || count !== records.length) throw Error("Missing race results");
  let replay = before;
  for (const r of records) {
    const rules = r.difficulty
      ? { difficulty: r.difficulty, rival: r.rival, cupId: r.cupId, round: r.round }
      : undefined;
    const clean: RaceRecord = {
      id: r.id,
      vehicleId: r.vehicleId,
      trackId: r.trackId,
      distanceId: r.distanceId,
      completedAt: r.completedAt,
      etMs: r.etMs,
      rtMs: r.rtMs,
      trapMps: r.trapMps,
    };
    replay = settleFinish(replay, clean, r.won ? "player" : r.won === false ? "opponent" : null, rules, availability);
    const paid = replay.progression?.raceHistory[0];
    if (
      paid?.id !== r.id ||
      paid.reward !== r.reward ||
      paid.bonus !== r.bonus ||
      paid.prize !== r.prize ||
      paid.xp !== r.xp
    )
      throw Error("Invalid race receipt");
  }
  if (
    !sameWallet(replay, after) ||
    replay.stats.racesCompleted !== after.stats.racesCompleted ||
    replay.xp !== after.xp
  )
    throw Error("Race settlement mismatch");
}

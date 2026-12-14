import { raceDistanceLabels } from "./racing/distances";
import type { PlayerProgression, RaceRecord } from "./progression";
import { acquire } from "./store";
import { playableCatalog } from "./vehicles/availability";

// Local time is an input to the offline rules, never evidence of a verified date.
function period(date: Date) {
  const y = date.getFullYear(),
    m = date.getMonth() + 1,
    d = date.getDate();
  const month = y + "-" + String(m).padStart(2, "0");
  return {
    month,
    day: month + "-" + String(d).padStart(2, "0"),
    distance: (["quarter", "half", "mile"] as const)[(y + m + d) % 3],
  };
}
export function goals(p: PlayerProgression, date: Date, availability = playableCatalog) {
  const { day, month, distance } = period(date);
  const daily = "daily-" + day,
    monthly = "monthly-" + month;
  const wins = p.raceHistory.filter((h) => h.won && period(new Date(h.completedAt)).month === month).length;
  const target = availability.listVehicles().length;
  return {
    daily,
    monthly,
    distance,
    dailyLabel: "Win · " + raceDistanceLabels[distance],
    dailyDone: p.achievements.includes(daily),
    monthlyDone: p.achievements.includes(monthly),
    wins,
    collection: new Set(p.vehicles.filter(v => availability.has(v.configuration.vehicleId)).map(v => v.configuration.vehicleId)).size,
    blueprintAvailable: availability.has("arc-sport"),
    target,
    blueprint: p.unlocks.includes("blueprint-arc"),
    owned: p.vehicles.some((v) => v.configuration.vehicleId === "arc-sport"),
  };
}
export const dailyPrize = 300,
  monthlyPrize = 1500;
export function completeGoals(
  p: PlayerProgression,
  record: Pick<RaceRecord, "completedAt" | "won" | "id" | "distanceId">,
  totalWins: number,
  availability = playableCatalog,
) {
  if (!record.won) return { progression: p, bonus: 0 };
  // Only award after the finish has been recorded, including this win in the monthly count.
  if (p.raceHistory[0]?.id !== record.id) throw Error("Unrecorded finish");
  const g = goals(p, new Date(record.completedAt), availability),
    earned: string[] = [];
  let bonus = 0;
  if (!g.dailyDone && record.distanceId === g.distance) {
    earned.push(g.daily);
    bonus += dailyPrize;
  }
  if (!g.monthlyDone && g.wins >= 3) {
    earned.push(g.monthly);
    bonus += monthlyPrize;
  }
  const unlocks = g.blueprintAvailable && !g.blueprint && totalWins >= 3 ? [...p.unlocks, "blueprint-arc"] : p.unlocks;
  return {
    progression: { ...p, unlocks, achievements: [...earned, ...p.achievements].slice(0, 500) },
    bonus,
  };
}
export function redeemBlueprint(p: PlayerProgression, availability = playableCatalog) {
  if (!availability.has("arc-sport")) throw Error("Legacy blueprint retained; reward vehicle unavailable");
  if (!p.unlocks.includes("blueprint-arc") || p.unlocks.includes("claimed-arc") || p.bracket)
    throw Error("Blueprint unavailable");
  const grant = acquire(p, "blueprint-arc", "arc-sport", availability);
  return {
    ...grant,
    activeVehicleId: p.activeVehicleId ?? grant.activeVehicleId,
    unlocks: [...p.unlocks, "claimed-arc"],
  };
}

import type { PlayerProgression } from "./progression";
import { playableCatalog } from "./vehicles/availability";
import { vehicleRegistry } from "./vehicles/catalog";
import type { DifficultyLevel } from "./ai/difficulty";
import type { RaceDistanceId } from "./racing/distances";

// Rival identities, story, progression and rewards are independent of vehicle content.
// Resolve a model from the supplied eligible catalog at invitation time.
export const rivals = [
  {
    id: "quay",
    name: "Mika Vale",
    role: "Street Rookie",
    difficulty: 1,
    distance: "quarter",
    seed: 125,
    bonus: 500,
  },
  {
    id: "front",
    name: "Ren Soto",
    role: "Frontline",
    difficulty: 2,
    distance: "quarter",
    seed: 201,
    bonus: 750,
  },
  {
    id: "freight",
    name: "Dao In",
    role: "Diesel King",
    difficulty: 3,
    distance: "half",
    seed: 331,
    bonus: 1000,
  },
  {
    id: "forge",
    name: "Joss Ward",
    role: "Muscle Master",
    difficulty: 4,
    distance: "quarter",
    seed: 412,
    bonus: 1500,
  },
  {
    id: "grip",
    name: "Kai Tor",
    role: "AWD Specialist",
    difficulty: 5,
    distance: "half",
    seed: 522,
    bonus: 2000,
  },
  {
    id: "pressure",
    name: "Nia Skye",
    role: "Boost Monster",
    difficulty: 6,
    distance: "mile",
    seed: 616,
    bonus: 3000,
  },
  {
    id: "signal",
    name: "Ash Venn",
    role: "Drag Legend",
    difficulty: 7,
    distance: "quarter",
    seed: 788,
    bonus: 5000,
  },
] as const;
export type Rival = (typeof rivals)[number];
export function rivalById(id: string) {
  const rival = rivals.find((r) => r.id === id);
  if (!rival) throw Error("Unknown rival");
  return rival;
}
export function beaten(p: PlayerProgression, r: Rival) {
  return p.unlocks.includes("rival-v1-" + r.id);
}
export function rivalVehicle(r: Rival, availability = playableCatalog): string | null {
  const all = [...availability.listVehicles()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const preferred = all.filter(v => {
    const engine = vehicleRegistry.getEngine(v.stockEngineId);
    switch (r.id) {
      case "front": return v.drivetrain === "FWD";
      case "freight": return engine.fuel === "diesel";
      case "forge": return v.drivetrain === "RWD" && (v.category === "muscle" || v.category === "classic");
      case "grip": return v.drivetrain === "AWD";
      case "pressure": return engine.maxBoostPa > 0;
      case "signal": return v.category === "drag";
      default: return true;
    }
  });
  const pool = preferred.length ? preferred : all;
  return pool.length ? pool[r.seed % pool.length].id : null;
}
export function rivalUnlocked(p: PlayerProgression, r: Rival) {
  return !p.bracket && rivals.slice(0, r.difficulty - 1).every(prior => beaten(p, prior));
}
export function available(p: PlayerProgression, r: Rival, availability = playableCatalog) {
  return rivalVehicle(r, availability) !== null && rivalUnlocked(p,r) &&
    p.vehicles.some(v => availability.has(v.configuration.vehicleId));
}
export function challenge(p: PlayerProgression | undefined, r: Rival, availability = playableCatalog) {
  const fixedVehicle = rivalVehicle(r, availability);
  if (!p || !fixedVehicle || !available(p, r, availability)) throw Error("Rival unavailable; finish the previous event or acquire a released vehicle");
  return { rival: r.id, seed: r.seed, difficulty: r.difficulty, fixedVehicle };
}
export function validateInvitation(
  p: PlayerProgression | undefined,
  selection: { rival: string; difficulty: DifficultyLevel; fixedVehicle?: string; seed: number },
  distance: RaceDistanceId,
  availability = playableCatalog,
) {
  const r = rivalById(selection.rival);
  const invite = challenge(p, r, availability);
  if (
    distance !== r.distance ||
    selection.difficulty !== invite.difficulty ||
    selection.fixedVehicle !== invite.fixedVehicle ||
    selection.seed !== invite.seed
  )
    throw Error("Invalid rival invitation");
}
export function defeatRival(p: PlayerProgression, r: Rival, availability = playableCatalog) {
  challenge(p, r, availability);
  return recordRivalVictory(p, r);
}
export function recordRivalVictory(p: PlayerProgression, r: Rival) {
  if (!rivalUnlocked(p, r)) throw Error("Rival unavailable");
  if (beaten(p, r)) return p;
  return { ...p, unlocks: [...p.unlocks, "rival-v1-" + r.id] };
}
export function rivalBest(p: PlayerProgression, r: Rival) {
  const best = p.raceHistory.reduce(
    (best, h) => (h.rival === r.id ? Math.min(h.etMs, best) : best),
    Infinity,
  );
  return Number.isFinite(best) ? (best / 1000).toFixed(3) + " s" : null;
}

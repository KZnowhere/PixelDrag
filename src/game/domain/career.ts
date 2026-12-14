import type { PlayerProgression } from "./progression";
import { playableCatalog } from "./vehicles/availability";
import type { DifficultyLevel } from "./ai/difficulty";
import type { RaceDistanceId } from "./racing/distances";

// Version one rivals use the factory configuration with a fixed driver seed.
export const rivals = [
  {
    id: "quay",
    name: "Mika Vale",
    role: "Street Rookie",
    vehicle: "vector-saloon",
    difficulty: 1,
    distance: "quarter",
    seed: 125,
    bonus: 500,
  },
  {
    id: "front",
    name: "Ren Soto",
    role: "Frontline",
    vehicle: "prototype-fwd",
    difficulty: 2,
    distance: "quarter",
    seed: 201,
    bonus: 750,
  },
  {
    id: "freight",
    name: "Dao In",
    role: "Diesel King",
    vehicle: "prototype-awd-diesel",
    difficulty: 3,
    distance: "half",
    seed: 331,
    bonus: 1000,
  },
  {
    id: "forge",
    name: "Joss Ward",
    role: "Muscle Master",
    vehicle: "iron-eight",
    difficulty: 4,
    distance: "quarter",
    seed: 412,
    bonus: 1500,
  },
  {
    id: "grip",
    name: "Kai Tor",
    role: "AWD Specialist",
    vehicle: "apex-r",
    difficulty: 5,
    distance: "half",
    seed: 522,
    bonus: 2000,
  },
  {
    id: "pressure",
    name: "Nia Skye",
    role: "Boost Monster",
    vehicle: "flare-gt",
    difficulty: 6,
    distance: "mile",
    seed: 616,
    bonus: 3000,
  },
  {
    id: "signal",
    name: "Ash Venn",
    role: "Drag Legend",
    vehicle: "rail-special",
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
export function available(p: PlayerProgression, r: Rival) {
  return playableCatalog.has(r.vehicle) && rivals.slice(0, r.difficulty - 1).every((prior) => beaten(p, prior));
}
export function challenge(p: PlayerProgression | undefined, r: Rival) {
  if (!p || !available(p, r) || p.bracket) throw Error("Finish the previous event first");
  return { rival: r.id, seed: r.seed, difficulty: r.difficulty, fixedVehicle: r.vehicle };
}
export function validateInvitation(
  p: PlayerProgression | undefined,
  selection: { rival: string; difficulty: DifficultyLevel; fixedVehicle?: string; seed: number },
  distance: RaceDistanceId,
) {
  const r = rivalById(selection.rival);
  const invite = challenge(p, r);
  if (
    distance !== r.distance ||
    selection.difficulty !== invite.difficulty ||
    selection.fixedVehicle !== invite.fixedVehicle ||
    selection.seed !== invite.seed
  )
    throw Error("Invalid rival invitation");
}
export function defeatRival(p: PlayerProgression, r: Rival) {
  challenge(p, r);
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

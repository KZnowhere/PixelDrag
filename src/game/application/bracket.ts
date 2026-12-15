import { type Cup, type Opponent, qualifies, buildLock, parseBracket } from "../domain/cup";
import { active } from "../domain/workshop";
import { playableCatalog } from "../domain/vehicles/availability";
import type { PlayerProgression } from "../domain/progression";
import { runCalibrationTrial } from "./ai/calibration";
import type { DifficultyLevel } from "../domain/ai/difficulty";

export function cupOpponentPool(c: Cup, availability = playableCatalog) {
  return availability.listVehicles().filter(v => qualifies(c, v.id));
}
export function enterCup(p: PlayerProgression, c: Cup, id: string, seed: number, availability = playableCatalog) {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 4294967295) throw Error("Invalid cup seed");
  const car = active(p);
  if (car) availability.require(car.configuration.vehicleId);
  if (
    p.bracket ||
    p.cupHistory?.some((r) => r.id === id) ||
    !car ||
    !qualifies(c, car.configuration.vehicleId, p)
  )
    throw Error("Ineligible entry");
  const pool = [...cupOpponentPool(c, availability)].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  if (!pool.length) throw Error("No eligible released opponent");
  // Seven independent driver seeds, not seven unique vehicle models.
  // Keep persisted V2 fields stock: the same chassis and skill are used for heats and live races.
  const field = Array.from({ length: 7 }, (_, i) => ({
    seed: 1 + (((seed + i * 311) >>> 0) % 4294967294),
    vehicle: pool[(seed + i) % pool.length].id,
    difficulty: Math.min(
      7,
      (c.id === "open" ? 4 : c.id === "pro" ? 3 : 1) + Math.floor(Math.log2(i + 1)),
    ) as DifficultyLevel,
  }));
  // Seed the non-player heats before accepting the fee. Each winner advances.
  function heat(a: Opponent, b: Opponent, round = 0) {
    const time = (o: Opponent) =>
      runCalibrationTrial(
        { vehicleId: o.vehicle, trackId: "professional", distanceId: "quarter" },
        o.difficulty,
        (o.seed + round) >>> 0,
      ).totalMs ?? Infinity;
    const left = time(a),
      right = time(b);
    if (!Number.isFinite(Math.min(left, right))) throw Error("Both entrants failed qualifying");
    return left <= right ? a : b;
  }
  const opponents = [
    field[0],
    heat(field[1], field[2]),
    heat(heat(field[3], field[4]), heat(field[5], field[6]), 1),
  ];
  const bracket = parseBracket(
    { version: 2, id, cup: c.id, owner: car.id, lock: buildLock(car), round: 0, field, opponents },
    p,
  );
  return { ...p, bracket };
}

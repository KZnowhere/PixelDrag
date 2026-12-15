import type { OwnedVehicle, PlayerProgression } from "./progression";
import { vehicleRegistry as registry } from "./vehicles/catalog";
import { rating, ranks } from "./performance";
import type { DifficultyLevel } from "./ai/difficulty";
import { fitted, active } from "./workshop";
import { performancePartIds } from "./parts/mechanical";
import { encodeCupLock, migrateCupLock } from "./parts/cupLock";
import { isRetiredPrototypeId } from "./vehicles/retiredIds";

export const rounds = ["Quarter-final", "Semi-final", "Final"];
export const cups = [
  { id: "street", name: "Street Cup", fee: 150, prize: 1350, limit: 3, rule: "Class A or lower" },
  { id: "stock", name: "Stock Cup", fee: 100, prize: 1200, limit: 6, rule: "Factory mechanics" },
  { id: "FWD", name: "FWD Cup", fee: 180, prize: 1650, limit: 6, rule: "Front drive" },
  { id: "RWD", name: "RWD Cup", fee: 250, prize: 2150, limit: 6, rule: "Rear drive" },
  { id: "AWD", name: "AWD Cup", fee: 350, prize: 2650, limit: 6, rule: "All-wheel drive" },
  { id: "diesel", name: "Diesel Cup", fee: 200, prize: 1850, limit: 6, rule: "Diesel engine" },
  { id: "na", name: "Naturally Aspirated Cup", fee: 250, prize: 2000, limit: 6, rule: "No forced induction" },
  { id: "turbo", name: "Turbo Cup", fee: 300, prize: 2500, limit: 6, rule: "Turbo induction" },
  { id: "clean", name: "No-Nitrous Cup", fee: 250, prize: 2100, limit: 6, rule: "No nitrous kit" },
  { id: "pro", name: "Pro Drag Championship", fee: 600, prize: 4800, limit: 5, rule: "S or R class" },
  { id: "open", name: "Unlimited Drag", fee: 800, prize: 6400, limit: 6, rule: "Open class" },
] as const;
export type Cup = (typeof cups)[number];
export type Opponent = { vehicle: string; seed: number; difficulty: DifficultyLevel };
export type Bracket = {
  version: 1 | 2;
  id: string;
  cup: string;
  owner: string;
  lock: string;
  round: number;
  field: readonly Opponent[];
  opponents: readonly Opponent[];
};
export type CupResult = { id: string; cup: string; wins: number };
export function cupById(id: string) {
  const c = cups.find((c) => c.id === id);
  if (!c) throw Error("Unknown cup");
  return c;
}
export function qualifies(c: Cup, id: string, p?: PlayerProgression) {
  const { engine, drive } = fitted(id, p).powertrain;
  const car = active(p, id);
  if (p && !car) return false;
  if (c.id === "stock")
    return (
      !car ||
      (!performancePartIds(car.installed).length &&
        !Object.keys(car.tune ?? {}).length &&
        // Paid fitting kits remain reusable. None engages with the complete stock powertrain below.
        car.configuration.engineId === registry.getVehicle(id).stockEngineId &&
        car.configuration.transmissionId === registry.getVehicle(id).stockTransmissionId &&
        drive.layout === registry.getVehicle(id).drivetrain)
    );
  if (c.id === "diesel") return engine.fuel === "diesel";
  if (c.id === "clean") return !car?.installed?.includes("n2o");
  if (c.id === "na") return engine.induction === "naturally-aspirated";
  if (c.id === "turbo") return engine.induction.includes("turbo");
  if (c.id === "open") return true;
  if (c.id === "street" || c.id === "pro") {
    const { grade } = rating(id, p);
    return ranks.indexOf(grade) <= c.limit && (c.id !== "pro" || ranks.indexOf(grade) >= 4);
  }
  return c.id === drive.layout;
}
export function buildLock(car: OwnedVehicle) {
  return encodeCupLock(car, performancePartIds(car.installed));
}
/** Ordinary edits may preserve a paid cup or explicitly forfeit at its current round.
 * Only trusted race settlement can advance a round or grant a win. */
export function assertCupEdit(before: PlayerProgression | undefined, after: PlayerProgression,
  mode: "edit" | "recovery" | "archiveRecovery" | "entry" = "edit") {
  const prior = before?.bracket, next = after.bracket;
  if (!prior) {
    if (next && mode !== "entry") throw Error("Cup entry requires a transaction");
    if (next && before?.cupHistory?.some(h => h.id === next.id)) throw Error("Cup already ended");
    if (before && (mode === "archiveRecovery"
        ? (before.cupHistory ?? []).some(row => !after.cupHistory?.some(n=>JSON.stringify(row) === JSON.stringify(n)))
        : JSON.stringify(before.cupHistory ?? []) !== JSON.stringify(after.cupHistory ?? [])))
      throw Error(mode === "recovery" || mode === "archiveRecovery" ? "Cannot restore historical cup state" : "Cup history is read-only");
    return;
  }
  const car = after.vehicles.find(v => v.id === prior.owner);
  if (!car || after.activeVehicleId !== prior.owner || buildLock(car) !== prior.lock)
    throw Error("Cup build is locked");
  if (next) {
    if (JSON.stringify(prior) !== JSON.stringify(next) ||
        JSON.stringify(before?.cupHistory ?? []) !== JSON.stringify(after.cupHistory ?? []))
      throw Error("Cup bracket is locked");
  } else {
    if (mode !== "edit" || JSON.stringify(after.cupHistory ?? []) !== JSON.stringify([
      {id:prior.id,cup:prior.cup,wins:prior.round},...(before?.cupHistory ?? [])
    ].slice(0,50))) throw Error("Cup must be explicitly forfeited");
  }
}
export function parseBracket(raw: unknown, p: PlayerProgression): Bracket {
  const v = raw as Bracket;
  const car = p.vehicles.find((x) => x.id === p.activeVehicleId);
  if (
    !car ||
    (v?.version !== 1 && v?.version !== 2) ||
    typeof v.id !== "string" ||
    !/^[-a-zA-Z0-9]{1,70}$/.test(v.id) ||
    v.owner !== car.id ||
    ![0, 1, 2].includes(v.round)
  )
    throw Error("Cup build is locked");
  const lock = migrateCupLock(v.version, v.lock, car, performancePartIds(car.installed));
  const cup = cupById(v.cup);
  if (v.version === 1 && ((cup.id === "stock" && car.installed?.length) ||
      (car.installed?.includes("header") && car.installed.includes("titanium")))) throw Error("Invalid legacy bracket installation");
  if (
    (!isRetiredPrototypeId(car.configuration.vehicleId) && !qualifies(cup, car.configuration.vehicleId, p)) ||
    !Array.isArray(v.field) ||
    v.field.length !== 7 ||
    !Array.isArray(v.opponents) ||
    v.opponents.length !== 3
  )
    throw Error("Invalid bracket");
  const field = v.field.map(({ vehicle, seed, difficulty }) => {
    if (
      (typeof vehicle !== "string" || (!isRetiredPrototypeId(vehicle) && !qualifies(cup, vehicle))) ||
      !Number.isSafeInteger(seed) ||
      seed < 1 ||
      seed > 4294967295 ||
      !Number.isInteger(difficulty) ||
      difficulty < 1 ||
      difficulty > 7
    )
      throw Error("Invalid competitor");
    return Object.freeze({ vehicle, seed, difficulty });
  });
  const opponents = v.opponents.map(({ seed }, i) => {
    const racer = field.slice(2 ** i - 1, 2 ** (i + 1) - 1).find((x) => x.seed === seed);
    if (!racer) throw Error("Invalid opponent");
    return racer;
  });
  if (new Set(field.map((f) => f.seed)).size !== 7) throw Error("Duplicate competitor");
  return Object.freeze({
    version: 2,
    id: v.id,
    cup: cup.id,
    owner: car.id,
    lock,
    round: v.round,
    field,
    opponents,
  });
}
export function advanceCup(p: PlayerProgression, won: boolean) {
  const b = p.bracket;
  if (!b) throw Error("No active cup");
  if (won && b.round < 2) return { ...p, bracket: { ...b, round: b.round + 1 } };
  return {
    ...p,
    bracket: undefined,
    cupHistory: [{ id: b.id, cup: b.cup, wins: won ? 3 : b.round }, ...(p.cupHistory ?? [])].slice(0, 50),
  };
}

import { vehicleRegistry } from "../vehicles/catalog";
import { parts, compatible, equipmentSlot, partCategory } from "../store";
import { emptyProgression, parseProgression, type OwnedVehicle } from "../progression";
import { fitted } from "../workshop";
import { calibrate, type Tune } from "../tuning";
import type { OpponentDefinition } from "./opponents";
import { resolveDifficulty, type DifficultyLevel } from "./difficulty";

/** Deterministic, ephemeral AI build. Uses player fitment and tuning, not speed overrides.
 * Stock cups and class matches opt out; no player profile or wallet mutation.
 */
export function createOpponentBuild(definition: OpponentDefinition, level: DifficultyLevel, upgrades: boolean) {
  const profile = resolveDifficulty(level);
  const chassis = vehicleRegistry.getVehicle(definition.configuration.vehicleId);
  const base: OwnedVehicle = { id: "ai-build", configuration: definition.configuration };
  let budget = Math.max(0, profile.conversionBudget - definition.conversionCost), spent = 0;
  const installed: string[] = [], slots = new Set<string>();
  const candidates = level <= 2 ? ["sport", "ecu"] :
    level <= 4 ? ["radial", "ecu", "jets", "lsd", "rally", "pump"] :
    ["slick", "radial", "ecu", "jets", "lsd", "circuit", "pump", "port", "bore", "strip", "cooler", "clutch"];
  if (upgrades) {
    for (const id of candidates) {
      const part = parts.find(p => p.id === id);
      if (!part || partCategory(part) !== "performance" || slots.has(equipmentSlot(part)) || part.price > budget ||
          !compatible(chassis, part, base)) continue;
      installed.push(id); slots.add(equipmentSlot(part)); budget -= part.price; spent += part.price;
    }
  }
  const tune: Tune = upgrades && level >= 3 ? {
    front: 205 + 5 * (definition.driverSeed % 3),
    rear: 205 - 5 * Math.floor(level / 2),
    damping: 4700 + 100 * level,
  } : {};
  const car = { ...base, installed, tune };
  const progression = parseProgression({ ...emptyProgression(), vehicles: [car], activeVehicleId: car.id,
    parts: installed.map(id => ({ id: "ai-" + id, partId: id, quantity: 1 })) });
  const setup = calibrate(fitted(chassis.id, progression), tune);
  return Object.freeze({ setup, installed: Object.freeze(installed), tune: Object.freeze(tune), spent });
}

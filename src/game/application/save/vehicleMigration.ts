import { projectVehicleOwnership, VEHICLE_SAVE_POLICY_VERSION } from "../../domain/vehicles/legacyOwnership";
import { productionCatalog, type CatalogAvailability } from "../../domain/vehicles/availability";
import { parseSave } from "./schema";

/** Idempotent migration/read adapter for v0/v1/v2 saves.
 * parseSave upgrades historical formats; catalog changes only affect the derived view.
 * No balance, ownership, timestamps, event or active-vehicle fields are rewritten.
 * Unknown/invalid mechanical definitions still reject rather than substituting a car.
 */
export function migrateVehicleSave(value: unknown, availability: CatalogAvailability = productionCatalog) {
  const document = parseSave(value);
  const ownership = projectVehicleOwnership(document.progress.player?.progression, availability);
  return Object.freeze({ policyVersion: VEHICLE_SAVE_POLICY_VERSION, document, ownership });
}

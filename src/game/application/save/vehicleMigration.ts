import { projectVehicleOwnership, VEHICLE_SAVE_POLICY_VERSION } from "../../domain/vehicles/legacyOwnership";
import { productionCatalog, type CatalogAvailability } from "../../domain/vehicles/availability";
import { parseSave } from "./schema";

/** Idempotent migration/read adapter for v0/v1/v2 saves.
 * parseSave upgrades historical formats; catalog changes only affect the derived view.
 * No balance, ownership, timestamps or active-vehicle fields are rewritten.
 * CP07: parseBracket verifies the complete legacy V1 lock before projecting V2;
 * the event ID, owner, paid round, field and opponents are preserved.
 * Retired prototype IDs are parsed as non-playable archival records without chassis
 * resolution. Registered models still receive strict mechanical validation.
 * Pending race entitlements remain intact; unavailable ones are not automatically paid.
 */
export function migrateVehicleSave(value: unknown, availability: CatalogAvailability = productionCatalog) {
  const document = parseSave(value);
  const ownership = projectVehicleOwnership(document.progress.player?.progression, availability);
  return Object.freeze({ policyVersion: VEHICLE_SAVE_POLICY_VERSION, document, ownership });
}

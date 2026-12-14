import type { VehicleConfiguration } from "../vehicles/definitions";
import type { Tune } from "../tuning";
import type { OwnedVehicle } from "../progression";
import { partRegistry } from "../store";

/** Only these installed IDs may feed physics, ECU/tuning and mechanical keys.
 * Functional parts are deliberately retained. Unknown IDs fail closed.
 */
export const performancePartIds = (ids: readonly string[] = []) =>
  partRegistry.projectInstalled(ids).performance;

export function mechanicalProjection(configuration: VehicleConfiguration, ids: readonly string[] = [], tune: Tune = {}) {
  // Preserve identity and actual configuration. Order is not a mechanical modifier.
  // Do not serialize the entire OwnedVehicle or include style, price, inventory or wallet.
  return {
    configuration: {
      vehicleId: configuration.vehicleId,
      engineId: configuration.engineId,
      transmissionId: configuration.transmissionId,
      layout: configuration.layout ?? null,
      conversionParts: [...(configuration.conversionParts ?? [])].sort(),
    },
    installed: [...performancePartIds(ids)].sort(),
    tune: Object.entries(tune).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0),
  };
}
export function mechanicalKey(configuration: VehicleConfiguration, ids: readonly string[] = [], tune: Tune = {}) {
  return JSON.stringify(mechanicalProjection(configuration, ids, tune));
}
export function ownedMechanicalKey(car: OwnedVehicle) {
  return mechanicalKey(car.configuration, car.installed, car.tune);
}

import { prototypeCatalog, vehicleContent } from "./catalog";
import { vehicleLifecycleRecords } from "../../content/vehicles/lifecycle";
import { createVehicleLifecycleRegistry } from "./lifecycle";
import type { VehicleContentPackage } from "./contentPackage";

export const vehicleLifecycle = createVehicleLifecycleRegistry(
  vehicleLifecycleRecords, vehicleContent.listPackages(), prototypeCatalog.vehicles.map(v => v.id),
);

/** Deterministic snapshot of package and directly referenced shared components.
 * Local release validation hashes it with SHA-256; it is not a player-save signature.
 */
export function releaseContentSnapshot(pkg: VehicleContentPackage, registry = vehicleContent.registry) {
  const configurations = [registry.stockConfiguration(pkg.chassis.id), ...pkg.compatibleBuilds.map(b => b.configuration)];
  const powertrains = configurations.map(config => {
    const resolved = registry.resolveConfiguration(config);
    return { config, engine: resolved.engine, transmission: resolved.transmission };
  });
  return JSON.stringify({ package: pkg, powertrains });
}

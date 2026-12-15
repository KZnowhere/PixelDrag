import { describe, expect, it } from "vitest";
import { vehiclePackages } from "../../content/vehicles";
import { packageVehicleRegistry, vehicleRegistry, prototypeCatalog, createContentVehicleRegistry } from "./catalog";
import { productionCatalog } from "./availability";
import { sharedEngines, sharedTransmissions } from "../../content/components/shared";

const retiredIds = ["prototype-rwd", "prototype-fwd", "prototype-awd-diesel", "vector-saloon", "arc-sport", "iron-eight", "flare-gt", "apex-r", "mesa-pickup", "foundry-68", "rail-special"];

describe("PVR02 package-only registry foundation", () => {
  it("contains only independently registered content packages", () => {
    expect(packageVehicleRegistry.listVehicles().map(v => v.id)).toEqual(vehiclePackages.map(p => p.chassis.id));
    for (const id of retiredIds) expect(() => packageVehicleRegistry.getVehicle(id)).toThrow(/Unknown catalog ID/);
  });
  it("preserves released stock and supported configurations", () => {
    for (const v of productionCatalog.listVehicles()) {
      const config = packageVehicleRegistry.stockConfiguration(v.id);
      expect(packageVehicleRegistry.resolveConfiguration(config)).toEqual(vehicleRegistry.resolveConfiguration(config));
      const pkg = vehiclePackages.find(p => p.chassis.id === v.id)!;
      for (const build of pkg.compatibleBuilds) expect(packageVehicleRegistry.resolveConfiguration(build.configuration)).toEqual(vehicleRegistry.resolveConfiguration(build.configuration));
    }
  });
  it("preserves component IDs and supports an empty package catalog", () => {
    expect(sharedEngines.map(v => v.id)).toEqual(prototypeCatalog.engines.map(v => v.id));
    expect(sharedTransmissions.map(v => v.id)).toEqual(prototypeCatalog.transmissions.map(v => v.id));
    const empty = createContentVehicleRegistry({ vehicles: [], engines: sharedEngines, transmissions: sharedTransmissions }, { vehicles: [], engines: [], transmissions: [] });
    expect(empty.registry.listVehicles()).toEqual([]);
    expect(empty.registry.listEngines()).toHaveLength(sharedEngines.length);
  });
});

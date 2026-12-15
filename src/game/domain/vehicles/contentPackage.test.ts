import { describe, expect, it } from "vitest";
import { categoryIds, categoryRegistry } from "./categories";
import { createContentVehicleRegistry, vehicleContent, vehicleRegistry } from "./catalog";
import { createCatalogAvailability, productionCatalog } from "./availability";
import { vehicleAssetRoot, type ContentLibrary, type VehicleContentPackage } from "./contentPackage";

import { componentInputs, releasedChassis } from "./registryTestInputs";
// Test-only synthetic data derived from a verified mechanical fixture. Never registered in content/.
function sample(id = "test-content-pickup"): VehicleContentPackage {
  const stock = releasedChassis;
  return {
    schemaVersion: 1,
    identity: { manufacturer: "Fixture", model: "Pickup", variant: "Test", modelYear: 2026, tags: ["test"] },
    chassis: { ...stock, id, category: "diesel-truck", visualAssetId: id },
    priceCredits: 12500,
    visual: { assetId: id, manifestPath: vehicleAssetRoot("diesel-truck", id) + "/manifest.json" },
    evidence: [{ kind: "fictional", reference: "unit test", scope: "fixture only" }],
    compatibleBuilds: [],
  };
}
const empty = createCatalogAvailability([]);
const library = (vehicles: readonly VehicleContentPackage[]): ContentLibrary =>
  ({ vehicles, engines: [], transmissions: [] });

describe("VC03 category and individual content registry", () => {
  it("preserves stable categories including empty production groups", () => {
    expect(categoryIds).toHaveLength(11);
    expect(categoryRegistry.get("diesel-truck").label).toBe("Diesel Pickup");
    expect(empty.listCategories()).toHaveLength(11);
    expect(empty.listCategories().every(c => c.count === 0)).toBe(true);
    expect(empty.listCategories(false)).toEqual([]);
    expect(empty.listByCategory("diesel-truck")).toEqual([]);
    expect(productionCatalog.listByCategory("diesel-truck")).toHaveLength(1);
    expect(() => categoryRegistry.get("unknown")).toThrow("Unknown");
  });
  it("registers two different models in one category without changing shared physics", () => {
    const a = sample(), b = sample("test-content-pickup-two");
    const content = createContentVehicleRegistry(componentInputs, library([a, b]));
    expect(content.listByCategory("diesel-truck")).toHaveLength(2);
    expect(content.registry.listVehicles()).toHaveLength(2);
    expect(content.registry.listEngines()).toHaveLength(componentInputs.engines.length);
    expect(content.registry.listTransmissions()).toHaveLength(componentInputs.transmissions.length);
    for (const pkg of [a, b]) {
      const resolved = content.registry.resolveConfiguration(content.registry.stockConfiguration(pkg.chassis.id));
      expect(resolved.chassis.id).toBe(pkg.chassis.id);
      expect(resolved.engine.id).toBe(pkg.chassis.stockEngineId);
      expect(content.getPackage(pkg.chassis.id)?.priceCredits).toBe(12500);
    }
    expect(content.registry.getEngine(a.chassis.stockEngineId)).toBe(content.registry.getEngine(b.chassis.stockEngineId));
    expect(vehicleContent.getPackage(a.chassis.id)).toBeUndefined();
    expect(vehicleContent.getPackage(b.chassis.id)).toBeUndefined();
    expect(vehicleRegistry.listVehicles().some(v => v.id === a.chassis.id || v.id === b.chassis.id)).toBe(false);
    expect(productionCatalog.has(a.chassis.id)).toBe(false);
  });
  it("rejects duplicate model IDs, reused assets, and invalid component references", () => {
    const a = sample(), b = sample("test-content-two");
    expect(() => createContentVehicleRegistry(componentInputs, library([a, a]))).toThrow("Duplicate vehicle");
    expect(() => createContentVehicleRegistry(componentInputs, library([a, {
      ...b, chassis: { ...b.chassis, visualAssetId: a.visual.assetId },
      visual: { ...b.visual, assetId: a.visual.assetId },
    }]))).toThrow("Duplicate vehicle visual asset");
    expect(() => createContentVehicleRegistry(componentInputs, library([{
      ...a, chassis: { ...a.chassis, stockEngineId: "missing-engine" },
    }]))).toThrow("Missing stock");
    expect(() => createContentVehicleRegistry(componentInputs, {
      ...library([]), engines: [componentInputs.engines[0]],
    })).toThrow("Duplicate ID");
  });
  it("rejects incorrect asset paths, missing provenance, invalid prices and mismatched builds", () => {
    const a = sample();
    for (const bad of [
      { ...a, visual: { ...a.visual, manifestPath: "../manifest.json" } },
      { ...a, evidence: [] },
      { ...a, priceCredits: -1 },
      { ...a, compatibleBuilds: [{ id: "invalid", configuration: vehicleRegistry.stockConfiguration(releasedChassis.id) }] },
    ]) expect(() => createContentVehicleRegistry(componentInputs, library([bad]))).toThrow();
  });
  it("copies package metadata and validates declared compatibility using the existing resolver", () => {
    const tags = ["test"];
    const a = sample();
    const source = { ...a, identity: { ...a.identity, tags } };
    const c = createContentVehicleRegistry(componentInputs, library([source]));
    tags.push("changed");
    expect(c.getPackage(a.chassis.id)?.identity.tags).toEqual(["test"]);
    expect(Object.isFrozen(c.getPackage(a.chassis.id)?.chassis)).toBe(true);
    const wrong = { ...a, compatibleBuilds: [{ id: "wrong", configuration: {
      vehicleId: a.chassis.id, engineId: a.chassis.stockEngineId,
      transmissionId: a.chassis.stockTransmissionId, layout: "FWD" as const,
    } }] };
    expect(() => createContentVehicleRegistry(componentInputs, library([wrong]))).toThrow("Unsupported drive layout");
  });
});

import { describe, expect, it } from "vitest";
import { createContentVehicleRegistry, prototypeCatalog, vehicleContent } from "./catalog";
import { createCatalogAvailability, fixtureCatalog, productionCatalog } from "./availability";
import { vehicleAssetRoot, type VehicleContentPackage } from "./contentPackage";
import { createVehicleLifecycleRegistry, releaseGates, releaseReportRoot,
  type VehicleLifecycleRecord, type VehicleStatus } from "./lifecycle";
import { vehicleLifecycle } from "./releaseCatalog";

const category = "diesel-truck" as const;
const chassis = prototypeCatalog.vehicles.find(v => v.id === "mesa-pickup")!;
function model(id: string): VehicleContentPackage {
  return {
    schemaVersion: 1, identity: { manufacturer: "Test", model: id, variant: "Stock", modelYear: 2026, tags: ["test"] },
    chassis: { ...chassis, id, category, visualAssetId: id },
    priceCredits: 12500, visual: { assetId: id, manifestPath: vehicleAssetRoot(category, id) + "/manifest.json" },
    audioProfileId: "test", evidence: [{ kind: "fictional", reference: "unit fixture", scope: "registry test only" }],
    compatibleBuilds: [],
  };
}
const a = model("vc08-model-a"), b = model("vc08-model-b");
const content = createContentVehicleRegistry(prototypeCatalog, { vehicles: [a, b], engines: [], transmissions: [] });
const steps: VehicleStatus[] = ["PLANNED", "IN_DEVELOPMENT", "CALIBRATION", "QA_REVIEW", "RELEASED", "RETIRED"];
function history(pkg: VehicleContentPackage, status: VehicleStatus): VehicleLifecycleRecord {
  const vehicleId = pkg.chassis.id;
  return { vehicleId, category, history: steps.slice(0, steps.indexOf(status) + 1)
    .map(status => ({ status, date: "2026-12-14", reference: "synthetic metadata test" })),
    ...(status === "RELEASED" || status === "RETIRED" ? { approval: {
      reviewedBy: "synthetic", reviewedOn: "2026-12-14", contentSha256: "a".repeat(64), manifestSha256: "b".repeat(64),
      reports: releaseGates.map(gate => ({ gate, path: releaseReportRoot(category, vehicleId) + gate + ".json", sha256: "c".repeat(64) })),
    } } : {}),
  };
}
describe("VC08 catalog integration matrix", () => {
  const cases: [VehicleStatus, VehicleStatus, number][] = [
    ["PLANNED", "IN_DEVELOPMENT", 0],
    ["CALIBRATION", "QA_REVIEW", 0],
    ["RELEASED", "QA_REVIEW", 1],
    ["RELEASED", "RELEASED", 2],
    ["RETIRED", "RELEASED", 1],
    ["RETIRED", "RETIRED", 0],
  ];
  it.each(cases)("handles %s and %s with %i playable models", (first, second, count) => {
    // These are synthetic metadata approvals, not vehicle release evidence.
    const lifecycle = createVehicleLifecycleRegistry([history(a, first), history(b, second)],
      content.listPackages(), prototypeCatalog.vehicles.map(v => v.id));
    const availability = createCatalogAvailability(lifecycle.releasedIds(), false, content.registry);
    expect(availability.listVehicles()).toHaveLength(count);
    expect(availability.listCategories()).toHaveLength(11);
    expect(availability.listByCategory(category)).toHaveLength(count);
    expect(availability.listCategories(false)).toHaveLength(count ? 1 : 0);
    for (const [pkg, status] of [[a, first], [b, second]] as const) {
      const id = pkg.chassis.id;
      expect(availability.has(id)).toBe(status === "RELEASED");
      if (status !== "RELEASED") expect(() => availability.require(id)).toThrow("unavailable");
      expect(content.registry.resolveConfiguration(content.registry.stockConfiguration(id)).chassis.id).toBe(id);
    }
    expect(prototypeCatalog.vehicles.every(v => !availability.has(v.id))).toBe(true);
  });
  it("keeps real production and test-only content isolated", () => {
    expect(productionCatalog.listVehicles().map(v => v.id)).toEqual(vehicleLifecycle.releasedIds());
    expect(fixtureCatalog.listVehicles().map(v => v.id)).toEqual(prototypeCatalog.vehicles.map(v => v.id));
    for (const pkg of [a, b]) {
      expect(vehicleContent.getPackage(pkg.chassis.id)).toBeUndefined();
      expect(productionCatalog.has(pkg.chassis.id)).toBe(false);
    }
    expect(() => createCatalogAvailability([a.chassis.id, a.chassis.id], false, content.registry)).toThrow("Duplicate");
  });
});

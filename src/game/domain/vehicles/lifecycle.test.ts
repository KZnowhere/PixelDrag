import { describe, expect, it } from "vitest";
import { createContentVehicleRegistry } from "./catalog";
import { vehicleAssetRoot, type VehicleContentPackage } from "./contentPackage";
import { canTransition, createVehicleLifecycleRegistry, releaseGates, releaseReportRoot,
  type ReleaseApproval, type VehicleLifecycleRecord, type VehicleStatus } from "./lifecycle";
import { vehicleLifecycle } from "./releaseCatalog";
import { productionCatalog, playableCatalog } from "./availability";

import { componentInputs, releasedChassis } from "./registryTestInputs";
import { retiredPrototypeIds } from "./retiredIds";
const car = releasedChassis;
const id = "test-lifecycle-pickup";
const pkg: VehicleContentPackage = {
  schemaVersion: 1, identity: { manufacturer: "Fixture", model: "Pickup", variant: "Test", modelYear: 2026, tags: ["test"] },
  chassis: { ...car, id, category: "diesel-truck", visualAssetId: id },
  visual: { assetId: id, manifestPath: vehicleAssetRoot("diesel-truck", id) + "/manifest.json" },
  priceCredits: 12500, audioProfileId: "test-audio",
  evidence: [{ kind: "fictional", reference: "test only", scope: "synthetic fixture" }], compatibleBuilds: [],
};
const sequence: VehicleStatus[] = ["PLANNED", "IN_DEVELOPMENT", "CALIBRATION", "QA_REVIEW", "RELEASED", "RETIRED"];
const approval: ReleaseApproval = {
  reviewedBy: "test reviewer", reviewedOn: "2026-12-14", contentSha256: "a".repeat(64), manifestSha256: "b".repeat(64),
  reports: releaseGates.map(gate => ({ gate, path: releaseReportRoot("diesel-truck", id) + gate + ".json", sha256: "c".repeat(64) })),
};
const record = (states: readonly VehicleStatus[]): VehicleLifecycleRecord => ({
  vehicleId: id, category: "diesel-truck",
  history: states.map(status => ({ status, date: "2026-12-14", reference: "synthetic test" })),
  ...(states.includes("RELEASED") ? { approval } : {}),
});
const content = createContentVehicleRegistry(componentInputs, { vehicles: [pkg], engines: [], transmissions: [] });
const packages = content.listPackages();
describe("VC04 vehicle lifecycle", () => {
  it("production eligibility equals released lifecycle IDs and excludes legacy fixtures", () => {
    expect(productionCatalog.listVehicles().map(v => v.id)).toEqual(vehicleLifecycle.releasedIds());
    expect(retiredPrototypeIds.every(id => !productionCatalog.has(id))).toBe(true);
    expect(playableCatalog).toBe(productionCatalog);
  });
  it("only RELEASED enters production eligibility; retired content remains mechanically resolvable", () => {
    for (let i = 1; i <= sequence.length; i++) {
      const r = createVehicleLifecycleRegistry([record(sequence.slice(0, i))], packages);
      expect(r.get(id)?.status).toBe(sequence[i - 1]);
      expect(r.releasedIds()).toEqual(i === 5 ? [id] : []);
      expect(r.canAcquire(id)).toBe(i === 5);
      expect(content.registry.stockConfiguration(id).vehicleId).toBe(id);
    }
  });
  it("accepts a planning record without a package and rejects calibration without one", () => {
    expect(createVehicleLifecycleRegistry([record(sequence.slice(0, 2))], []).releasedIds()).toEqual([]);
    expect(() => createVehicleLifecycleRegistry([record(sequence.slice(0, 3))], [])).toThrow("registered package");
    expect(() => createVehicleLifecycleRegistry([], packages)).toThrow("Missing lifecycle record");
  });
  it("requires ordered transitions and prevents promotion of legacy IDs", () => {
    expect(canTransition("QA_REVIEW", "CALIBRATION")).toBe(true);
    expect(canTransition("RETIRED", "RELEASED")).toBe(false);
    expect(() => createVehicleLifecycleRegistry([record(["PLANNED", "RELEASED"])], packages)).toThrow("transition");
    expect(() => createVehicleLifecycleRegistry([{ ...record(["PLANNED"]), vehicleId: retiredPrototypeIds[0] }], [], retiredPrototypeIds)).toThrow("legacy");
    expect(() => createVehicleLifecycleRegistry([{ ...record(["PLANNED"]), category: "coupe" }], packages)).toThrow("category mismatch");
    const r = record(sequence.slice(0, 2));
    expect(() => createVehicleLifecycleRegistry([{ ...r, history: [r.history[0], { ...r.history[1], date: "2026-12-13" }] }], packages)).toThrow("history");
  });
  it("rejects release without complete reviewed evidence and audio", () => {
    const released = record(sequence.slice(0, 5));
    expect(() => createVehicleLifecycleRegistry([{ ...released, approval: undefined }], packages)).toThrow("approval");
    expect(() => createVehicleLifecycleRegistry([{ ...released, approval: { ...approval, reports: approval.reports.slice(1) } }], packages)).toThrow("Incomplete");
    expect(() => createVehicleLifecycleRegistry([{ ...released, approval: { ...approval, reports: [...approval.reports, approval.reports[0]] } }], packages)).toThrow("duplicate");
    expect(() => createVehicleLifecycleRegistry([{ ...released, approval: { ...approval, contentSha256: "invalid" } }], packages)).toThrow("approval");
    expect(() => createVehicleLifecycleRegistry([released], [{ ...pkg, audioProfileId: undefined }])).toThrow("audio profile");
    expect(() => createVehicleLifecycleRegistry([{ ...record(["PLANNED"]), approval }], packages)).toThrow("release transition");
  });
  it("does not allow caller mutation of history or approval", () => {
    const source = record(sequence.slice(0, 5));
    const r = createVehicleLifecycleRegistry([source], packages).get(id)!;
    expect(Object.isFrozen(r.history)).toBe(true);
    expect(Object.isFrozen(r.history[0])).toBe(true);
    expect(Object.isFrozen(r.approval?.reports[0])).toBe(true);
  });
});

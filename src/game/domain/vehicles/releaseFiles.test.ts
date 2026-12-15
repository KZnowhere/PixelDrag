import { describe, expect, it } from "vitest";
import { vehicleContent, createContentVehicleRegistry } from "./catalog";
import { vehicleLifecycle, releaseContentSnapshot } from "./releaseCatalog";
import { releaseGates, releaseReportRoot, type ReleaseApproval } from "./lifecycle";
import { vehicleAssetRoot, type VehicleContentPackage } from "./contentPackage";
import { repositoryReleaseReader, sha256, validateReleaseFiles } from "./releaseFiles.node";

import { componentInputs, releasedChassis } from "./registryTestInputs";

describe("VC04 mandatory repository release file gate", () => {
  it("checks every actual released or retired package against reviewed files", () => {
    const read = repositoryReleaseReader();
    for (const model of vehicleLifecycle.list()) {
      if (model.status !== "RELEASED" && model.status !== "RETIRED") continue;
      const pkg = vehicleContent.getPackage(model.vehicleId);
      if (!pkg || !model.approval) throw new Error("Missing reviewed vehicle: " + model.vehicleId);
      validateReleaseFiles(pkg, model.approval, releaseContentSnapshot(pkg), read);
    }
  });
});

function fixture() {
  // Synthetic in-memory files prove validation behavior; they are never game assets or approval evidence.
  const id = "test-release-assets", category = "diesel-truck" as const;
  const chassis = { ...releasedChassis, id, category, visualAssetId: id };
  const root = vehicleAssetRoot(category, id);
  const pkg: VehicleContentPackage = {
    schemaVersion: 1, chassis, identity: { manufacturer: "Test", model: "Truck", variant: "Fixture", modelYear: 2026, tags: [] },
    priceCredits: 1, visual: { assetId: id, manifestPath: root + "/manifest.json" },
    audioProfileId: "test", evidence: [{ kind: "fictional", reference: "test", scope: "test" }], compatibleBuilds: [],
  };
  const c = createContentVehicleRegistry(componentInputs, { vehicles: [pkg], engines: [], transmissions: [] });
  const snapshot = releaseContentSnapshot(pkg, c.registry), contentSha256 = sha256(snapshot);
  const files = new Map<string, Uint8Array>();
  const put = (path: string, value: unknown) => {
    const bytes = Buffer.from(JSON.stringify(value));
    files.set(path, bytes);
    return sha256(bytes);
  };
  const roles = ["body", "paint-mask", "windows", "front-wheel", "rear-wheel", "thumbnail", "audio"];
  const assets = roles.map(role => {
    const path = root + "/" + role + ".bin";
    return { role, path, sha256: put("public/" + path, "synthetic " + role) };
  });
  const manifestPath = "public/" + pkg.visual.manifestPath;
  const manifest = { schemaVersion: 1, vehicleId: id, assetId: id, files: assets };
  const reports = releaseGates.map(gate => {
    const path = releaseReportRoot(category, id) + gate + ".json";
    return { gate, path, sha256: put(path, {
      vehicleId: id, gate, result: "passed", reviewedBy: "Test", reviewedOn: "2026-12-14",
      contentSha256, summary: "synthetic test only",
    }) };
  });
  const approval: ReleaseApproval = { reviewedBy: "Test", reviewedOn: "2026-12-14", contentSha256,
    manifestSha256: put(manifestPath, manifest), reports };
  const read = (path: string) => {
    const bytes = files.get(path);
    if (!bytes) throw new Error("Missing file: " + path);
    return bytes;
  };
  return { pkg, snapshot, files, put, assets, manifest, manifestPath, approval, read };
}
describe("VC04 release evidence integrity", () => {
  it("accepts a matching synthetic snapshot, manifest and nine reports", () => {
    const f = fixture();
    expect(() => validateReleaseFiles(f.pkg, f.approval, f.snapshot, f.read)).not.toThrow();
  });
  it("rejects changes to reviewed content, missing assets and modified reports", () => {
    const f = fixture();
    expect(() => validateReleaseFiles(f.pkg, f.approval, f.snapshot + "changed", f.read)).toThrow("content changed");
    const path = "public/" + f.assets[0].path, bytes = f.files.get(path)!;
    f.files.delete(path);
    expect(() => validateReleaseFiles(f.pkg, f.approval, f.snapshot, f.read)).toThrow("Missing file");
    f.files.set(path, bytes);
    f.put(f.approval.reports[0].path, { result: "passed" });
    expect(() => validateReleaseFiles(f.pkg, f.approval, f.snapshot, f.read)).toThrow("hash mismatch");
  });
  it("rejects incomplete asset roles and path traversal even if manifest hash matches", () => {
    const f = fixture();
    let hash = f.put(f.manifestPath, { ...f.manifest, files: f.assets.slice(1) });
    expect(() => validateReleaseFiles(f.pkg, { ...f.approval, manifestSha256: hash }, f.snapshot, f.read)).toThrow("asset roles");
    hash = f.put(f.manifestPath, { ...f.manifest, files: [...f.assets, { ...f.assets[0], path: "../escape.png" }] });
    expect(() => validateReleaseFiles(f.pkg, { ...f.approval, manifestSha256: hash }, f.snapshot, f.read)).toThrow("asset reference");
  });
  it("rejects failed or unrelated reports even with matching byte hashes", () => {
    const f = fixture(), report = f.approval.reports[0];
    const sha = f.put(report.path, { vehicleId: f.pkg.chassis.id, gate: report.gate, result: "failed",
      reviewedBy: "Test", reviewedOn: "2026-12-14", contentSha256: f.approval.contentSha256, summary: "failure" });
    expect(() => validateReleaseFiles(f.pkg, { ...f.approval, reports: [{ ...report, sha256: sha }, ...f.approval.reports.slice(1)] }, f.snapshot, f.read)).toThrow("Invalid release evidence");
  });
});

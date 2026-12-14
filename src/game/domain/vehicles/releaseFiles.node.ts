// Node-only build validation. Never import this module from a browser component.
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { vehicleAssetRoot, type VehicleContentPackage } from "./contentPackage";
import { isSha256, type ReleaseApproval } from "./lifecycle";

export const sha256 = (bytes: string | Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
type ReadReleaseFile = (path: string) => Uint8Array;
const requiredRoles = ["body", "paint-mask", "windows", "front-wheel", "rear-wheel", "thumbnail", "audio"] as const;
const allowedRoles: readonly string[] = [...requiredRoles, "extra"];
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid release JSON object");
  return value as Record<string, unknown>;
};
const safePath = (path: string) => typeof path === "string" &&
  path.split("/").every(segment => /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(segment)) &&
  !path.split("/").some(segment => segment === "." || segment === "..");
const nonempty = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const validDate = (v: unknown): v is string => typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;

export function repositoryReleaseReader(root = process.cwd()): ReadReleaseFile {
  const base = realpathSync(root);
  return path => {
    if (!safePath(path)) throw new Error("Unsafe release file path: " + path);
    const file = realpathSync(resolve(base, path));
    const inside = relative(base, file);
    if (!inside || inside === ".." || inside.startsWith(".." + sep) || isAbsolute(inside) ||
        !statSync(file).isFile()) throw new Error("Release path is not a repository file: " + path);
    return readFileSync(file);
  };
}
function verifiedBytes(read: ReadReleaseFile, path: string, digest: unknown) {
  if (!safePath(path) || !isSha256(digest)) throw new Error("Invalid release file reference: " + path);
  const bytes = read(path);
  if (!bytes.length || sha256(bytes) !== digest) throw new Error("Release file hash mismatch: " + path);
  return bytes;
}
function json(bytes: Uint8Array) {
  return object(JSON.parse(Buffer.from(bytes).toString("utf8")));
}

/** Validate real bytes and evidence against one reviewed content snapshot.
 * The reports are attestations, not a substitute for performing their tests.
 */
export function validateReleaseFiles(pkg: VehicleContentPackage, approval: ReleaseApproval,
  snapshot: string, read: ReadReleaseFile) {
  if (sha256(snapshot) !== approval.contentSha256) throw new Error("Released content changed: " + pkg.chassis.id);
  const manifest = json(verifiedBytes(read, "public/" + pkg.visual.manifestPath, approval.manifestSha256));
  if (manifest.schemaVersion !== 1 || manifest.vehicleId !== pkg.chassis.id ||
      manifest.assetId !== pkg.visual.assetId || !Array.isArray(manifest.files))
    throw new Error("Invalid released vehicle manifest: " + pkg.chassis.id);
  const root = vehicleAssetRoot(pkg.chassis.category, pkg.chassis.id) + "/";
  const paths = new Set<string>(), roles = new Set<string>();
  for (const value of manifest.files) {
    const entry = object(value), path = entry.path, role = entry.role;
    if (typeof path !== "string" || !safePath(path) || !path.startsWith(root) ||
        path === pkg.visual.manifestPath || paths.has(path) ||
        typeof role !== "string" || !allowedRoles.includes(role))
      throw new Error("Invalid or duplicate released asset reference");
    paths.add(path);
    roles.add(role);
    verifiedBytes(read, "public/" + path, entry.sha256);
  }
  if (requiredRoles.some(role => !roles.has(role))) throw new Error("Missing required vehicle asset roles");
  for (const reference of approval.reports) {
    const report = json(verifiedBytes(read, reference.path, reference.sha256));
    if (report.vehicleId !== pkg.chassis.id || report.gate !== reference.gate ||
        report.result !== "passed" || report.contentSha256 !== approval.contentSha256 ||
        !nonempty(report.reviewedBy) || !validDate(report.reviewedOn) ||
        report.reviewedOn > approval.reviewedOn || !nonempty(report.summary))
      throw new Error("Invalid release evidence: " + reference.gate);
  }
}

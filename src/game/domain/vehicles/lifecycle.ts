import { categoryRegistry, type VehicleCategory } from "./categories";
import type { VehicleContentPackage } from "./contentPackage";

export const vehicleStatuses = Object.freeze([
  "PLANNED", "IN_DEVELOPMENT", "CALIBRATION", "QA_REVIEW", "RELEASED", "RETIRED",
] as const);
export type VehicleStatus = (typeof vehicleStatuses)[number];

export const releaseGates = Object.freeze([
  "specification", "mechanical", "visual", "audio", "calibration",
  "gameplay", "responsive", "persistence", "rights",
] as const);
export type ReleaseGate = (typeof releaseGates)[number];

export interface LifecycleStep {
  readonly status: VehicleStatus;
  readonly date: string; // ISO calendar date, UTC-independent
  readonly reference: string; // reviewed PR, commit, or documentation
}
export interface ReleaseApproval {
  readonly reviewedBy: string;
  readonly reviewedOn: string;
  /** SHA-256 of releaseContentSnapshot, checked locally before build. */
  readonly contentSha256: string;
  readonly manifestSha256: string;
  readonly reports: readonly {
    readonly gate: ReleaseGate;
    readonly path: string; // relative to repository root
    readonly sha256: string;
  }[];
}
export interface VehicleLifecycleRecord {
  readonly vehicleId: string;
  readonly category: VehicleCategory;
  readonly history: readonly LifecycleStep[];
  readonly approval?: ReleaseApproval;
}
const transitions: Readonly<Record<VehicleStatus, readonly VehicleStatus[]>> = {
  PLANNED: ["IN_DEVELOPMENT"],
  IN_DEVELOPMENT: ["CALIBRATION"],
  CALIBRATION: ["IN_DEVELOPMENT", "QA_REVIEW"],
  QA_REVIEW: ["IN_DEVELOPMENT", "CALIBRATION", "RELEASED"],
  RELEASED: ["RETIRED"],
  RETIRED: [],
};
export const canTransition = (from: VehicleStatus, to: VehicleStatus) =>
  vehicleStatuses.includes(from) && transitions[from].includes(to);
const text = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const id = (value: string) => typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const date = (value: string) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export const isSha256 = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const fail = (message: string): never => { throw new RangeError(message); };
export const releaseReportRoot = (category: VehicleCategory, vehicleId: string) =>
  "src/game/content/vehicles/" + category + "/" + vehicleId + "/release/";

function validateApproval(record: VehicleLifecycleRecord, pkg: VehicleContentPackage, release: LifecycleStep) {
  const a = record.approval;
  if (!a || !text(a.reviewedBy) || !date(a.reviewedOn) || a.reviewedOn > release.date ||
      a.reviewedOn < record.history[0].date || !isSha256(a.contentSha256) || !isSha256(a.manifestSha256))
    return fail("Missing or invalid release approval: " + record.vehicleId);
  if (!pkg.audioProfileId) fail("Release requires an audio profile: " + record.vehicleId);
  const gates = new Set<ReleaseGate>();
  if (!Array.isArray(a.reports)) fail("Missing release reports");
  for (const report of a.reports) {
    if (!releaseGates.includes(report.gate) || gates.has(report.gate) ||
        report.path !== releaseReportRoot(record.category, record.vehicleId) + report.gate + ".json" ||
        !isSha256(report.sha256)) fail("Invalid or duplicate release report");
    gates.add(report.gate);
  }
  if (gates.size !== releaseGates.length) fail("Incomplete release gates: " + record.vehicleId);
  return Object.freeze({ ...a, reports: Object.freeze(a.reports.map(r => Object.freeze({ ...r }))) });
}

/** Lifecycle is reviewed source content, never mutable player data.
 * Planned models may exist without a chassis; calibration onwards needs valid registered content.
 */
export function createVehicleLifecycleRegistry(records: readonly VehicleLifecycleRecord[],
  packages: readonly VehicleContentPackage[], legacyIds: readonly string[] = []) {
  const pkgById = new Map(packages.map(pkg => [pkg.chassis.id, pkg]));
  if (pkgById.size !== packages.length) fail("Duplicate lifecycle package");
  const legacy = new Set(legacyIds);
  const entries = new Map<string, Readonly<VehicleLifecycleRecord & { status: VehicleStatus }>>();
  for (const r of records) {
    if (!id(r.vehicleId) || entries.has(r.vehicleId) || legacy.has(r.vehicleId))
      fail("Duplicate, invalid or legacy lifecycle ID: " + r.vehicleId);
    categoryRegistry.get(r.category);
    if (!Array.isArray(r.history) || r.history.length === 0 || r.history[0].status !== "PLANNED")
      fail("Lifecycle must begin PLANNED");
    for (let i = 0; i < r.history.length; i++) {
      const step = r.history[i], previous = r.history[i - 1];
      if (!vehicleStatuses.includes(step.status) || !date(step.date) || !text(step.reference) ||
          (previous && (step.date < previous.date || !canTransition(previous.status, step.status))))
        fail("Invalid lifecycle transition or history: " + r.vehicleId);
    }
    const status = r.history[r.history.length - 1].status;
    const pkg = pkgById.get(r.vehicleId);
    if (pkg && pkg.chassis.category !== r.category) fail("Lifecycle category mismatch");
    if (!pkg && r.history.some(s => s.status === "CALIBRATION")) fail("Lifecycle requires a registered package");
    const release = r.history.find(s => s.status === "RELEASED");
    if (!release && r.approval !== undefined) fail("Approval requires a release transition");
    const approval = release && pkg ? validateApproval(r, pkg, release) : undefined;
    if (release && !approval) fail("Release requires validated content");
    entries.set(r.vehicleId, Object.freeze({
      vehicleId: r.vehicleId, category: r.category, status,
      history: Object.freeze(r.history.map(s => Object.freeze({ ...s }))),
      ...(approval ? { approval } : {}),
    }));
  }
  for (const pkg of packages) if (!entries.has(pkg.chassis.id))
    fail("Missing lifecycle record: " + pkg.chassis.id);
  return Object.freeze({
    get: (vehicleId: string) => entries.get(vehicleId),
    list: () => Object.freeze([...entries.values()]),
    releasedIds: () => Object.freeze([...entries.values()].filter(r => r.status === "RELEASED").map(r => r.vehicleId)),
    canAcquire: (vehicleId: string) => entries.get(vehicleId)?.status === "RELEASED",
  });
}

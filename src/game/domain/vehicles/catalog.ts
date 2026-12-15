import { resolveInstallation, validateEnginePackage, validateTransmissionFitment } from "./fitment";
import { gearboxKinds } from "../powertrain/transmission";
import { validateCalibration } from "../powertrain/engine";
import { prototypeCatalog } from "./stock";
import { assembleVehicleContent, type ContentLibrary } from "./contentPackage";
import { vehiclePackages } from "../../content/vehicles";
import { powertrainLibrary } from "../../content/components/library";
export { prototypeCatalog } from "./stock";
import { categories, vehiclePlatforms, type Platform } from "./platform";
import { prototypeVehicle, validateVehicle } from "../vehicle";
import type { ChassisDefinition, EngineDefinition, TransmissionDefinition, VehicleCatalog, VehicleConfiguration } from "./definitions";

const fail = (message: string): never => { throw new RangeError(message); };
const positive = (n: number) => Number.isFinite(n) && n > 0;
const fraction = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1;
const validId = (id: string) => typeof id === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);
function validateIdentity(value: { id: string; name: string }): void {
  if (!validId(value.id) || typeof value.name !== "string" || !value.name.trim()) fail("Invalid catalog identity");
}
export function validateEngine(e: EngineDefinition): void {
  validateIdentity(e);
  validateCalibration(e);
  validateEnginePackage(e.packaging);
  if (!["petrol", "diesel"].includes(e.fuel) || !["inline", "v", "flat", "rotary"].includes(e.layout) ||
      !Number.isSafeInteger(e.cylinders) || e.cylinders < 1 || e.cylinders > 16 ||
      !positive(e.displacementM3) ||
      ![e.idleRpm, e.redlineRpm, e.limiterRpm].every(positive) ||
      !(e.idleRpm < e.redlineRpm && e.redlineRpm <= e.limiterRpm)) fail("Invalid engine definition: " + e.id);
}
export function validateTransmission(t: TransmissionDefinition): void {
  validateIdentity(t);
  validateTransmissionFitment(t.fitment);
  if (!gearboxKinds.includes(t.kind) || ![t.shiftTimeS, t.efficiency, t.capacityNm, t.stallMultiplier].every(positive) ||
      (t.couplingNmS !== undefined && !positive(t.couplingNmS)) ||
      t.efficiency > 1 || t.stallMultiplier < 1 || t.stallMultiplier > 3 || !Array.isArray(t.forwardRatios) || !t.forwardRatios.length ||
      !Array.from(t.forwardRatios).every((ratio, i) => positive(ratio) && (i === 0 || ratio < t.forwardRatios[i - 1])) ||
      !Number.isFinite(t.reverseRatio) || t.reverseRatio >= 0 || !positive(t.finalDriveRatio)) fail("Invalid transmission: " + t.id);
}
export function validateChassis(v: ChassisDefinition): void {
  validateVehicle(v);
  const platform: Platform | undefined = vehiclePlatforms[v.platformId];
  if (!categories.includes(v.category) || !Object.prototype.hasOwnProperty.call(vehiclePlatforms, v.platformId) || !platform.layouts.includes(v.drivetrain)) fail("Invalid chassis platform");
  validateIdentity(v);
  if (!["hatchback", "coupe", "pickup"].includes(v.bodyStyle) ||
      ![v.widthM, v.heightM, v.frontOverhangM, v.centerOfGravityHeightM, v.dragCoefficient, v.frontalAreaM2, v.frontTireRadiusM, v.rearTireRadiusM].every(positive) ||
      v.frontOverhangM + v.wheelbaseM >= v.lengthM || v.centerOfGravityHeightM >= v.heightM ||
      v.frontalAreaM2 > v.widthM * v.heightM || !fraction(v.frontMassFraction) || v.frontMassFraction === 0 || v.frontMassFraction === 1 ||
      !fraction(v.frontDriveFraction) || !validId(v.stockEngineId) || !validId(v.stockTransmissionId) || !validId(v.visualAssetId) ||
      (v.drivetrain === "FWD" && v.frontDriveFraction !== 1) || (v.drivetrain === "RWD" && v.frontDriveFraction !== 0) ||
      (v.drivetrain === "AWD" && (v.frontDriveFraction === 0 || v.frontDriveFraction === 1))) fail("Invalid chassis: " + v.id);
}
function index<T extends { id: string }>(values: readonly T[], validate: (v: T) => void, freeze: (v: T) => T): ReadonlyMap<string, T> {
  const map = new Map<string, T>();
  for (const v of values) {
    validate(v);
    if (map.has(v.id)) fail("Duplicate ID: " + v.id);
    map.set(v.id, freeze(v));
  }
  return map;
}
/** Registry copies inputs and exposes immutable values, not mutable maps. */
export function createVehicleRegistry(data: VehicleCatalog) {
  const engines = index(data.engines, validateEngine, v => Object.freeze({ ...v, packaging: Object.freeze({ ...v.packaging }), torqueCurve: Object.freeze(v.torqueCurve.map(([rpm, nm]) => Object.freeze([rpm, nm] as const))) }));
  const transmissions = index(data.transmissions, validateTransmission, v => Object.freeze({ ...v, fitment: Object.freeze({ ...v.fitment, layouts: Object.freeze([...v.fitment.layouts]) }), forwardRatios: Object.freeze([...v.forwardRatios]) }));
  const vehicles = index(data.vehicles, validateChassis, v => Object.freeze({
    ...v,
    ...(v.factoryTire && { factoryTire: Object.freeze({ ...v.factoryTire }) }),
    ...(v.suspension && { suspension: Object.freeze({ ...v.suspension }) }),
  }));
  for (const v of vehicles.values()) {
    if (!engines.has(v.stockEngineId) || !transmissions.has(v.stockTransmissionId)) fail("Missing stock powertrain: " + v.id);
  }
  const requireEntry = <T>(map: ReadonlyMap<string, T>, id: string): T => {
    const value = map.get(id);
    if (value === undefined) return fail("Unknown catalog ID: " + id);
    return value;
  };
  const getVehicle = (id: string) => requireEntry(vehicles, id);
  const getEngine = (id: string) => requireEntry(engines, id);
  const getTransmission = (id: string) => requireEntry(transmissions, id);
  const stockConfiguration = (id: string): VehicleConfiguration => {
    const v = getVehicle(id);
    return Object.freeze({ vehicleId: v.id, engineId: v.stockEngineId, transmissionId: v.stockTransmissionId });
  };
  const resolveConfiguration = (config: VehicleConfiguration) => {
    const chassis = getVehicle(config.vehicleId);
    const engine = getEngine(config.engineId);
    const transmission = getTransmission(config.transmissionId);
    const installed = resolveInstallation(chassis, getEngine(chassis.stockEngineId), engine, transmission, config);
    return Object.freeze({ chassis, engine, transmission, ...installed });
  };
  return Object.freeze({
    listVehicles: () => Object.freeze([...vehicles.values()]),
    listEngines: () => Object.freeze([...engines.values()]),
    listTransmissions: () => Object.freeze([...transmissions.values()]),
    getVehicle, getEngine, getTransmission, stockConfiguration, resolveConfiguration,
  });
}

/** Validate new content with the same resolver as existing cars and races. */
export function createContentVehicleRegistry(legacy: VehicleCatalog, library: ContentLibrary) {
  const content = assembleVehicleContent(legacy, library);
  const registry = createVehicleRegistry(content.catalog);
  for (const pkg of content.listPackages()) {
    registry.resolveConfiguration(registry.stockConfiguration(pkg.chassis.id));
    for (const build of pkg.compatibleBuilds) registry.resolveConfiguration(build.configuration);
  }
  return Object.freeze({
    registry,
    getPackage: content.getPackage,
    listPackages: content.listPackages,
    listByCategory: content.listByCategory,
  });
}
/** Package-only registry for release-facing callers. Temporary compatibility resolver below
 * remains until historical saves and fixture-dependent consumers are migrated. */
const packagedContent: ContentLibrary = { vehicles: vehiclePackages, ...powertrainLibrary };
export const packageVehicleContent = createContentVehicleRegistry(
  { vehicles: [], engines: [], transmissions: [] },
  packagedContent,
);
export const packageVehicleRegistry = packageVehicleContent.registry;

// Transitional chassis compatibility only. Powertrain data is no longer
// sourced from the prototype container even for historical saves.
export const vehicleContent = createContentVehicleRegistry(
  { vehicles: prototypeCatalog.vehicles, engines: [], transmissions: [] },
  packagedContent,
);
export const vehicleRegistry = vehicleContent.registry;
export const DEFAULT_VEHICLE_ID = prototypeVehicle.id;

/** Independently packaged models use their own registry for mechanical work.
 * The fallback is temporary until historical save and fixture migration is complete. */
export function registryForVehicle(id: string) {
  return packageVehicleContent.getPackage(id) ? packageVehicleRegistry : vehicleRegistry;
}

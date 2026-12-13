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
  if (!["petrol", "diesel"].includes(e.fuel) || !["inline", "v"].includes(e.layout) ||
      !Number.isSafeInteger(e.cylinders) || e.cylinders < 1 || e.cylinders > 16 ||
      !positive(e.displacementM3) || !["naturally-aspirated", "turbocharged", "supercharged"].includes(e.induction) ||
      ![e.idleRpm, e.redlineRpm, e.limiterRpm].every(positive) ||
      !(e.idleRpm < e.redlineRpm && e.redlineRpm <= e.limiterRpm)) fail("Invalid engine definition: " + e.id);
}
export function validateTransmission(t: TransmissionDefinition): void {
  validateIdentity(t);
  if (t.kind !== "manual" || !Array.isArray(t.forwardRatios) || !t.forwardRatios.length ||
      !Array.from(t.forwardRatios).every((ratio, i) => positive(ratio) && (i === 0 || ratio < t.forwardRatios[i - 1])) ||
      !Number.isFinite(t.reverseRatio) || t.reverseRatio >= 0 || !positive(t.finalDriveRatio)) fail("Invalid transmission: " + t.id);
}
export function validateChassis(v: ChassisDefinition): void {
  validateVehicle(v);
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
  const engines = index(data.engines, validateEngine, v => Object.freeze({ ...v }));
  const transmissions = index(data.transmissions, validateTransmission, v => Object.freeze({ ...v, forwardRatios: Object.freeze([...v.forwardRatios]) }));
  const vehicles = index(data.vehicles, validateChassis, v => Object.freeze({ ...v }));
  if (!vehicles.size) fail("Empty vehicle registry");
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
    // V01 deliberately accepts stock components only. Swaps require later compatibility rules.
    if (config.engineId !== chassis.stockEngineId || config.transmissionId !== chassis.stockTransmissionId) fail("Unsupported powertrain configuration");
    return Object.freeze({ chassis, engine: getEngine(config.engineId), transmission: getTransmission(config.transmissionId) });
  };
  return Object.freeze({ listVehicles: () => Object.freeze([...vehicles.values()]), getVehicle, getEngine, getTransmission, stockConfiguration, resolveConfiguration });
}

/** Fictional engineering fixtures, not real manufacturer specifications. */
export const prototypeCatalog: VehicleCatalog = {
  engines: [
    { id: "petrol-i4-na", name: "1.6 L I4 petrol", fuel: "petrol", layout: "inline", cylinders: 4, displacementM3: .0016, induction: "naturally-aspirated", idleRpm: 800, redlineRpm: 7000, limiterRpm: 7300 },
    { id: "petrol-i6-turbo", name: "3.0 L I6 turbo petrol", fuel: "petrol", layout: "inline", cylinders: 6, displacementM3: .003, induction: "turbocharged", idleRpm: 800, redlineRpm: 7200, limiterRpm: 7500 },
    { id: "diesel-i4-turbo", name: "2.8 L I4 turbo diesel", fuel: "diesel", layout: "inline", cylinders: 4, displacementM3: .0028, induction: "turbocharged", idleRpm: 750, redlineRpm: 4200, limiterRpm: 4500 },
  ],
  transmissions: [
    { id: "manual-5-compact", name: "5-speed manual", kind: "manual", forwardRatios: [3.5, 1.95, 1.32, 1.03, .82], reverseRatio: -3.2, finalDriveRatio: 4.1 },
    { id: "manual-6-sport", name: "6-speed manual", kind: "manual", forwardRatios: [3.8, 2.2, 1.52, 1.19, 1, .8], reverseRatio: -3.5, finalDriveRatio: 3.7 },
    { id: "manual-6-pickup", name: "6-speed manual", kind: "manual", forwardRatios: [4.3, 2.33, 1.44, 1, .83, .67], reverseRatio: -4, finalDriveRatio: 3.9 },
  ],
  vehicles: [
    { ...prototypeVehicle, name: "Prototype RWD", bodyStyle: "coupe", widthM: 1.8, heightM: 1.35, frontOverhangM: .95, frontMassFraction: .52, centerOfGravityHeightM: .48, dragCoefficient: .32, frontalAreaM2: 2.05, frontTireRadiusM: .32, rearTireRadiusM: .33, frontDriveFraction: 0, stockEngineId: "petrol-i6-turbo", stockTransmissionId: "manual-6-sport", visualAssetId: "placeholder-coupe" },
    { id: "prototype-fwd", name: "Prototype FWD", bodyStyle: "hatchback", drivetrain: "FWD", lengthM: 3.95, wheelbaseM: 2.45, massKg: 1050, widthM: 1.7, heightM: 1.45, frontOverhangM: .78, frontMassFraction: .62, centerOfGravityHeightM: .52, dragCoefficient: .34, frontalAreaM2: 2.1, frontTireRadiusM: .29, rearTireRadiusM: .29, frontDriveFraction: 1, stockEngineId: "petrol-i4-na", stockTransmissionId: "manual-5-compact", visualAssetId: "placeholder-hatchback" },
    { id: "prototype-awd-diesel", name: "Prototype AWD Diesel", bodyStyle: "pickup", drivetrain: "AWD", lengthM: 5.2, wheelbaseM: 3.1, massKg: 1850, widthM: 1.85, heightM: 1.8, frontOverhangM: .95, frontMassFraction: .56, centerOfGravityHeightM: .75, dragCoefficient: .43, frontalAreaM2: 2.8, frontTireRadiusM: .36, rearTireRadiusM: .36, frontDriveFraction: .4, stockEngineId: "diesel-i4-turbo", stockTransmissionId: "manual-6-pickup", visualAssetId: "placeholder-pickup" },
  ],
};
export const vehicleRegistry = createVehicleRegistry(prototypeCatalog);
export const DEFAULT_VEHICLE_ID = prototypeVehicle.id;

import type { ChassisDefinition, Drivetrain, EngineDefinition, TransmissionDefinition, VehicleConfiguration } from "./definitions";
import { vehiclePlatforms, type Platform } from "./platform";
import { stockDrive } from "../powertrain/drivetrain";
import { manifoldTargetPa, stockEcu } from "../powertrain/induction";
import { fullLoadTorque } from "../powertrain/engine";

export interface EnginePackage {
  readonly massKg: number;
  readonly lengthM: number;
  readonly widthM: number;
  readonly heightM: number;
  readonly coolingKw: number;
  readonly mount: Platform["mount"];
  readonly orientation: Platform["orientation"];
  readonly bellhousing: string;
}
export interface TransmissionFitment {
  readonly bellhousing: string;
  readonly orientation: Platform["orientation"];
  readonly layouts: readonly Drivetrain[];
}

export const conversionComponents = {
  mounts: 450, adapter: 650, ecu: 800, radiator: 700,
  orientationKit: 1450, differential: 900, axles: 850, driveshaft: 650,
  transferCase: 1400, gearboxMount: 350,
} as const;
export type ConversionComponent = keyof typeof conversionComponents;

export function validateEnginePackage(p: EnginePackage) {
  if (!p || ![p.massKg, p.widthM, p.heightM, p.lengthM, p.coolingKw].every(n => Number.isFinite(n) && n > 0) ||
      !["compact","sport","heavy"].includes(p.mount) || !["longitudinal","transverse"].includes(p.orientation) || !p.bellhousing) {
    throw new RangeError("Invalid engine package");
  }
}

export function validateTransmissionFitment(p: TransmissionFitment) {
  if (!p.bellhousing || !["longitudinal","transverse"].includes(p.orientation) || !p.layouts.length ||
      !p.layouts.every(layout => ["FWD","RWD","AWD"].includes(layout))) throw new RangeError("Invalid gearbox fitment");
}

export function resolveInstallation(chassis: ChassisDefinition, stock: EngineDefinition, engine: EngineDefinition,
    transmission: TransmissionDefinition, config: VehicleConfiguration) {
  const platform: Platform = vehiclePlatforms[chassis.platformId];
  const layout = config.layout ?? chassis.drivetrain;
  const parts = new Set(config.conversionParts ?? []);
  const requirePart = (part: ConversionComponent) => {
    if (!parts.has(part)) throw new RangeError("Requires conversion component: " + part);
  };
  if ([...parts].some(p => !Object.prototype.hasOwnProperty.call(conversionComponents, p))) throw new RangeError("Unknown conversion component");
  if (!platform.layouts.includes(layout) || !transmission.fitment.layouts.includes(layout)) throw new RangeError("Unsupported drive layout");
  const pack = engine.packaging;
  if (pack.widthM > platform.bayWidthM || pack.heightM > platform.bayHeightM || pack.lengthM > platform.bayLengthM) throw new RangeError("Engine exceeds bay dimensions");
  if (pack.mount !== platform.mount || layout !== chassis.drivetrain) requirePart("mounts");
  if (pack.orientation !== platform.orientation || transmission.fitment.orientation !== platform.orientation) requirePart("orientationKit");
  if (pack.bellhousing !== transmission.fitment.bellhousing) requirePart("adapter");
  if (engine.id !== stock.id) requirePart("ecu");
  if (pack.coolingKw > platform.coolingKw) {
    requirePart("radiator");
    if (pack.coolingKw > platform.coolingKw * 1.5) throw new RangeError("Insufficient cooling capacity");
  }
  if (transmission.id !== chassis.stockTransmissionId) requirePart("gearboxMount");
  if (layout !== chassis.drivetrain) {
    for (const part of ["differential", "axles", "driveshaft", "gearboxMount"] as const) requirePart(part);
    if (layout === "AWD") requirePart("transferCase");
  }
  const ecu = stockEcu(engine);
  for (const [rpm] of engine.torqueCurve) {
    const boost = manifoldTargetPa(engine, rpm, 1, ecu.boostTargetPa);
    if (fullLoadTorque(engine, ecu, rpm, boost) > transmission.capacityNm) throw new RangeError("Gearbox torque capacity exceeded");
  }
  const drive = stockDrive(chassis, layout);
  const driveDelta = drive.massKg - stockDrive(chassis).massKg;
  const engineDelta = pack.massKg - stock.packaging.massKg;
  const massKg = chassis.massKg + engineDelta + driveDelta;
  const frontShare = layout === "FWD" ? .8 : layout === "AWD" ? .5 : .25;
  const frontMassFraction = (chassis.frontMassFraction * chassis.massKg + engineDelta * .85 + driveDelta * frontShare) / massKg;
  return { drive, massKg, frontMassFraction };
}

/** Pure quote and commit. The caller supplies the owned car's installed conversion components.
 * Returning a new account value keeps the balance and installed configuration in one update. */
export function applyConversion<T extends VehicleConfiguration>(current: T, balance: number,
    target: Pick<VehicleConfiguration, "engineId" | "transmissionId" | "layout">,
    resolver: (config: VehicleConfiguration) => unknown, installedParts: readonly ConversionComponent[]) {
  if (!Number.isSafeInteger(balance) || balance < 0) throw new RangeError("Invalid cash balance");
  const conversionParts = [...new Set([...(current.conversionParts ?? []), ...installedParts])];
  const configuration = { ...current, engineId: target.engineId, transmissionId: target.transmissionId,
    layout: target.layout ?? current.layout, conversionParts };
  resolver(configuration);
  const labor = (current.engineId !== configuration.engineId ? 500 : 0) +
    (current.transmissionId !== configuration.transmissionId ? 250 : 0) +
    (current.layout !== configuration.layout ? 400 : 0);
  const cost = labor + conversionParts.filter(p => !current.conversionParts?.includes(p)).reduce((sum, p) => sum + conversionComponents[p], 0);
  if (cost > balance) throw new RangeError("Insufficient funds");
  return { configuration, balance: balance - cost, cost };
}

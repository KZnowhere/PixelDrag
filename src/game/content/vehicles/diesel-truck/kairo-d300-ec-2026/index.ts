import { radiusM, type Tire } from "../../../../domain/physics/tire";
import type { ChassisDefinition } from "../../../../domain/vehicles/definitions";
import { vehicleAssetRoot, type VehicleContentPackage } from "../../../../domain/vehicles/contentPackage";
import { kd30, kd6, kdDrag } from "../../../components/kd";

export const kairoId = "kairo-d300-ec-2026";
export const d300Spec = {
  manufacturer: "Kairo Motors", model: "D300", variant: "Extended Cab 3.0T", year: 2026,
  body: "Extended Cab", tankL: 76, clearanceMm: 190, fuelSystem: "Common rail",
  front: "Double wishbone · Ventilated disc", rear: "Leaf spring · Drum",
} as const;

const tire: Tire = { compound: "street", rimInches: 15, widthMm: 215, aspectRatio: .70, pressureKpa: 205 };
export const d300: ChassisDefinition = {
  id: kairoId, name: "Kairo D300 Extended Cab 3.0T", category: "diesel-truck",
  bodyStyle: "pickup", platformId: "utility", visualAssetId: "kairo-d300-ec",
  lengthM: 5.23, heightM: 1.69, widthM: 1.81, wheelbaseM: 3.125, frontOverhangM: .90,
  massKg: 1790, frontMassFraction: .555, centerOfGravityHeightM: .68,
  dragCoefficient: .40, frontalAreaM2: 2.59,
  drivetrain: "RWD", frontDriveFraction: 0, rearDifferential: "open",
  stockEngineId: kd30.id, stockTransmissionId: kd6.id,
  factoryTire: tire, frontTireRadiusM: radiusM(tire), rearTireRadiusM: radiusM(tire), splitTires: true,
  suspension: { springRateNm: 73500, dampingNsM: 5200, frontBrakeFraction: .69, maxBrakeTorqueNm: 7050 },
};

const stock = { vehicleId: kairoId, engineId: kd30.id, transmissionId: kd6.id };
const awdKit = ["mounts", "differential", "axles", "driveshaft", "gearboxMount", "transferCase"] as const;
export const kairoPackage: VehicleContentPackage = {
  schemaVersion: 1,
  chassis: d300,
  identity: {
    manufacturer: d300Spec.manufacturer, model: d300Spec.model, variant: d300Spec.variant,
    modelYear: d300Spec.year, tags: ["diesel", "extended-cab", "turbo"],
  },
  priceCredits: 12500,
  visual: { assetId: d300.visualAssetId, manifestPath: vehicleAssetRoot(d300.category, kairoId) + "/manifest.json" },
  audioProfileId: "kd30-t",
  evidence: [
    { kind: "estimated", reference: "docs/kairo-d300.md", scope: "User-supplied dimensions, gearing and output targets, estimated chassis and diesel calibration" },
    { kind: "fictional", reference: "docs/kairo-d300.md", scope: "Kairo identity, original pixel art, synthesized sound and racing conversions" },
  ],
  compatibleBuilds: [
    { id: "manual-awd", configuration: { ...stock, layout: "AWD", conversionParts: awdKit } },
    { id: "drag-rwd", configuration: { ...stock, transmissionId: kdDrag.id, conversionParts: ["gearboxMount"] } },
    { id: "drag-awd", configuration: { ...stock, transmissionId: kdDrag.id, layout: "AWD", conversionParts: awdKit } },
  ],
};

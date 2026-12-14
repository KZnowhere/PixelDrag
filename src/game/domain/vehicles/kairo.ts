import { radiusM, type Tire } from "../physics/tire";
import { crankPowerW } from "../powertrain/engine";
import type { ChassisDefinition, EngineDefinition, TransmissionDefinition } from "./definitions";

export const kairoId = "kairo-d300-ec-2026";
export const d300Spec = {
  manufacturer: "Kairo Motors", model: "D300", variant: "Extended Cab 3.0T", year: 2026,
  body: "Extended Cab", tankL: 76, clearanceMm: 190, fuelSystem: "Common rail",
  front: "Double wishbone · Ventilated disc", rear: "Leaf spring · Drum",
} as const;

const tire: Tire = { compound: "street", rimInches: 15, widthMm: 215, aspectRatio: .70, pressureKpa: 205 };
const boost = 125000, ve = .84;
const charged = 1 + boost / 101325 * ve;
const atRatedPower = 140000 / crankPowerW(1, 3600);

// The catalog stores the atmospheric curve. Above 1,600 rpm the VGT reaches
// full pressure, so divide the reference targets by the full charge factor once.
export const kd30: EngineDefinition = {
  id: "kd30-t", name: "KD30-T 3.0 I4 diesel", layout: "inline", cylinders: 4,
  fuel: "diesel", displacementM3: .002999, induction: "variable-geometry-turbo",
  injectionMg: 88, pumpGramsPerS: 9.5, volumetricEfficiency: ve, maxBoostPa: boost,
  idleRpm: 750, redlineRpm: 4000, limiterRpm: 4550,
  torqueCurve: [
    [750, 142], [1000, 176], [1300, 209], [1600, 450 / charged], [2600, 450 / charged],
    [3000, 425 / charged], [3400, 390 / charged], [3600, atRatedPower / charged],
    [3800, 335 / charged], [4000, 285 / charged], [4550, 130 / charged],
  ],
  inertiaKgM2: .43, frictionNm: 28, throttleTimeS: .17, compressionRatio: 16.3, reliability: .96,
  packaging: {
    massKg: 254, lengthM: .81, widthM: .75, heightM: .84, coolingKw: 158,
    mount: "heavy", orientation: "longitudinal", bellhousing: "heavy",
  },
};

export const kd6: TransmissionDefinition = {
  id: "kd6-manual", name: "KD6 · 6-speed manual", kind: "manual",
  fitment: { bellhousing: "heavy", orientation: "longitudinal", layouts: ["RWD", "AWD"] },
  forwardRatios: [4.508, 2.449, 1.474, 1, .726, .578], reverseRatio: -4.193, finalDriveRatio: 3.727,
  shiftTimeS: .24, efficiency: .96, capacityNm: 650, stallMultiplier: 1, couplingNmS: 12, roadSpeedSensor: true,
};

export const kdDrag: TransmissionDefinition = {
  id: "kd4-drag", name: "KD4 · Drag automatic", kind: "drag-automatic",
  fitment: kd6.fitment, forwardRatios: [2.66, 1.56, 1, .70], reverseRatio: -2.15, finalDriveRatio: 3.08,
  shiftTimeS: .095, efficiency: .94, capacityNm: 1750, stallMultiplier: 2.1, couplingNmS: 17, roadSpeedSensor: true,
};

export const d300: ChassisDefinition = {
  id: kairoId, name: "Kairo D300 Extended Cab 3.0T", category: "diesel-truck", price: 12500,
  bodyStyle: "pickup", platformId: "utility", visualAssetId: "kairo-d300-ec",
  lengthM: 5.23, heightM: 1.69, widthM: 1.81, wheelbaseM: 3.125, frontOverhangM: .90,
  massKg: 1790, frontMassFraction: .555, centerOfGravityHeightM: .68,
  dragCoefficient: .40, frontalAreaM2: 2.59,
  drivetrain: "RWD", frontDriveFraction: 0, rearDifferential: "open",
  stockEngineId: kd30.id, stockTransmissionId: kd6.id,
  factoryTire: tire, frontTireRadiusM: radiusM(tire), rearTireRadiusM: radiusM(tire), splitTires: true,
  suspension: { springRateNm: 73500, dampingNsM: 5200, frontBrakeFraction: .69, maxBrakeTorqueNm: 7050 },
};

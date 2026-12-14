import type { EnginePackage, ConversionComponent, TransmissionFitment } from "./fitment";
import type { GearboxKind } from "../powertrain/transmission";
import type { inductionResponse } from "../powertrain/induction";
import type { EngineCalibration } from "../powertrain/engine";
import type { PlatformId, VehicleCategory } from "./platform";
import type { VehicleDefinition } from "../vehicle";
import type { Tire } from "../physics/tire";
import type { Suspension } from "../physics/suspension";

/** All quantities use SI units except explicitly named RPM and dimensionless ratios. */
export type Drivetrain = VehicleDefinition["drivetrain"];
export interface EngineDefinition extends EngineCalibration {
  readonly id: string;
  readonly name: string;
  readonly packaging: EnginePackage;
  readonly fuel: "petrol" | "diesel";
  readonly layout: "inline" | "v" | "flat" | "rotary";
  /** Number of cylinders, or rotors for a rotary engine. */
  readonly cylinders: number;
  readonly displacementM3: number;
  readonly induction: keyof typeof inductionResponse;
  readonly idleRpm: number;
  readonly redlineRpm: number;
  readonly limiterRpm: number;
}
export interface TransmissionDefinition {
  /** Torque transmitted per rad/s of speed difference across the coupling. */
  readonly couplingNmS?: number;
  /** Cross-check automatic shifts against vehicle speed during wheelspin. */
  readonly roadSpeedSensor?: boolean;
  readonly id: string;
  readonly name: string;
  readonly fitment: TransmissionFitment;
  readonly kind: GearboxKind;
  readonly shiftTimeS: number;
  readonly efficiency: number;
  readonly capacityNm: number;
  readonly stallMultiplier: number;
  readonly forwardRatios: readonly number[];
  readonly reverseRatio: number;
  readonly finalDriveRatio: number;
}
export interface ChassisDefinition extends VehicleDefinition {
  readonly price?: number;
  readonly factoryTire?: Tire;
  readonly suspension?: Suspension;
  readonly rearDifferential?: "open" | "limited-slip";
  readonly splitTires?: boolean;
  readonly name: string;
  readonly category: VehicleCategory;
  readonly platformId: PlatformId;
  readonly bodyStyle: "hatchback" | "coupe" | "pickup";
  readonly widthM: number;
  readonly heightM: number;
  readonly frontOverhangM: number;
  readonly frontMassFraction: number;
  readonly centerOfGravityHeightM: number;
  readonly dragCoefficient: number;
  readonly frontalAreaM2: number;
  readonly frontTireRadiusM: number;
  readonly rearTireRadiusM: number;
  readonly frontDriveFraction: number;
  readonly stockEngineId: string;
  readonly stockTransmissionId: string;
  readonly visualAssetId: string;
}
export interface VehicleConfiguration {
  readonly layout?: Drivetrain;
  readonly conversionParts?: readonly ConversionComponent[];
  readonly vehicleId: string;
  readonly engineId: string;
  readonly transmissionId: string;
}
export interface VehicleCatalog {
  readonly vehicles: readonly ChassisDefinition[];
  readonly engines: readonly EngineDefinition[];
  readonly transmissions: readonly TransmissionDefinition[];
}

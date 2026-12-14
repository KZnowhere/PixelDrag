import type { ChassisDefinition, Drivetrain } from "../vehicles/definitions";
import { clamp } from "./engine";

export type Differential = "open" | "limited-slip" | "locked";
export interface DriveAssembly {
  readonly layout: Drivetrain;
  readonly frontFraction: number;
  readonly frontDiff: Differential;
  readonly rearDiff: Differential;
  readonly centerDiff: Differential;
  readonly efficiency: number;
  readonly inertiaKgM2: number;
  readonly massKg: number;
  readonly axleLimitNm: number;
}

const assemblies = {
  FWD: { efficiency: .94, inertiaKgM2: .9, massKg: 85, axleLimitNm: 5200 },
  RWD: { efficiency: .92, inertiaKgM2: 1.2, massKg: 110, axleLimitNm: 8500 },
  AWD: { efficiency: .87, inertiaKgM2: 1.9, massKg: 165, axleLimitNm: 7500 },
} as const;

export function stockDrive(chassis: ChassisDefinition, layout = chassis.drivetrain): DriveAssembly {
  const frontFraction = layout === "FWD" ? 1 : layout === "RWD" ? 0 :
    chassis.drivetrain === "AWD" ? chassis.frontDriveFraction : .5;
  return { layout, frontFraction, ...assemblies[layout], frontDiff: "open", rearDiff: chassis.rearDifferential ?? "limited-slip", centerDiff: "open" };
}

export function validateDrive(drive: DriveAssembly) {
  const differentials = ["open", "limited-slip", "locked"];
  if (!(drive.layout in assemblies) || !Number.isFinite(drive.frontFraction) ||
      (drive.layout === "AWD" && !(drive.frontFraction > 0 && drive.frontFraction < 1)) ||
      (drive.layout === "FWD" && drive.frontFraction !== 1) || (drive.layout === "RWD" && drive.frontFraction !== 0) ||
      ![drive.frontDiff, drive.rearDiff, drive.centerDiff].every(d => differentials.includes(d)) ||
      ![drive.efficiency, drive.massKg, drive.axleLimitNm, drive.inertiaKgM2].every(n => Number.isFinite(n) && n > 0) ||
      drive.efficiency > 1) throw new RangeError("Invalid drivetrain configuration");
}

/** Carrier torque, measured downstream of the final drive. Excess axle torque is clipped by shaft capacity. */
export function splitAxleTorque(drive: DriveAssembly, inputNm: number, frontOmega = 0, rearOmega = 0) {
  validateDrive(drive);
  if (![inputNm, frontOmega, rearOmega].every(Number.isFinite)) throw new RangeError("Invalid shaft input");
  let frontFraction = drive.frontFraction;
  if (drive.layout === "AWD" && drive.centerDiff !== "open") {
    // A coupling biases available torque toward the slower axle. Limit transfer to preserve both driven axles.
    const strength = drive.centerDiff === "locked" ? .4 : .2;
    const difference = (rearOmega - frontOmega) / Math.max(10, Math.abs(rearOmega), Math.abs(frontOmega));
    frontFraction = clamp(frontFraction + strength * difference, .05, .95);
  }
  const delivered = inputNm * drive.efficiency;
  return {
    frontNm: clamp(delivered * frontFraction, -drive.axleLimitNm, drive.axleLimitNm),
    rearNm: clamp(delivered * (1 - frontFraction), -drive.axleLimitNm, drive.axleLimitNm),
  };
}

/** Maximum supported wheel torque on a split-grip axle. Open diffs deliver equal torque;
 * an LSD can bias up to 3:1, a spool can use both contact patches. */
export function axleGripLimitNm(kind: Differential, leftNm: number, rightNm: number) {
  if (![leftNm, rightNm].every(n => Number.isFinite(n) && n >= 0)) throw new RangeError("Invalid wheel grip");
  const weak = Math.min(leftNm, rightNm), strong = Math.max(leftNm, rightNm);
  if (kind === "locked") return leftNm + rightNm;
  return weak + Math.min(strong, weak * (kind === "open" ? 1 : 3));
}

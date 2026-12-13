import type { DriveAssembly } from "../powertrain/drivetrain";
import type { DriverInput } from "../physics/vehicle";
import { validateDrive } from "../powertrain/drivetrain";

export type BurnoutBrakeAxles = "front" | "rear" | "both";

/** Preview preparation assist: use the existing pedal and rated axle brake capacity.
 * Never modifies drivetrain layout, engine torque, wheel speed or tire temperature. */
export function burnoutBrakeAxles(drive: DriveAssembly): BurnoutBrakeAxles {
  validateDrive(drive);
  switch (drive.layout) {
    case "FWD": return "rear";
    case "RWD": return "front";
    case "AWD": return "both";
  }
}

export function burnoutDriverInput(drive: DriveAssembly, input: DriverInput): DriverInput {
  return { ...input, brakeAxles: burnoutBrakeAxles(drive) };
}

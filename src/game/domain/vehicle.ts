/** Simulation-facing data. SI units; no engine, DOM or sprite dependencies. */
export interface VehicleDefinition {
  readonly id: string;
  readonly lengthM: number;
  readonly wheelbaseM: number;
  readonly massKg: number;
  readonly drivetrain: "FWD" | "RWD" | "AWD";
}

export interface VehicleSnapshot {
  readonly distanceM: number;
  readonly speedMps: number;
}

export const prototypeVehicle: VehicleDefinition = Object.freeze({
  id: "prototype-rwd",
  lengthM: 4.5,
  wheelbaseM: 2.6,
  massKg: 1250,
  drivetrain: "RWD",
});

export function validateVehicle(vehicle: VehicleDefinition): void {
  if (!vehicle.id.trim() ||
      ![vehicle.lengthM, vehicle.wheelbaseM, vehicle.massKg].every(v => Number.isFinite(v) && v > 0) ||
      vehicle.wheelbaseM >= vehicle.lengthM ||
      !["FWD", "RWD", "AWD"].includes(vehicle.drivetrain)) {
    throw new RangeError("Invalid vehicle definition");
  }
}

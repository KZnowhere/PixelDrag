import type { VehicleDefinition, VehicleSnapshot } from "../domain/vehicle";

/** Renderer-neutral handoff. Domain data never references sprites or pixels. */
export interface VehicleVisualState {
  readonly vehicleId: string;
  readonly lengthM: number;
  readonly wheelbaseM: number;
  readonly distanceM: number;
  readonly speedMps: number;
}

export function toVisualState(vehicle: VehicleDefinition, snapshot: VehicleSnapshot): VehicleVisualState {
  return {
    vehicleId: vehicle.id,
    lengthM: vehicle.lengthM,
    wheelbaseM: vehicle.wheelbaseM,
    distanceM: snapshot.distanceM,
    speedMps: snapshot.speedMps,
  };
}

export interface VehicleRenderer {
  render(state: VehicleVisualState): void;
}

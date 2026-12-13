import type { VehicleSnapshot } from "../domain/vehicle";
import type { ChassisDefinition } from "../domain/vehicles/definitions";

/** Renderer handoff uses physical dimensions, not source asset pixel sizes. */
export interface VehicleVisualState {
  readonly vehicleId: string;
  readonly visualAssetId: string;
  readonly bodyStyle: ChassisDefinition["bodyStyle"];
  readonly lengthM: number;
  readonly heightM: number;
  readonly wheelbaseM: number;
  readonly frontOverhangM: number;
  readonly frontTireRadiusM: number;
  readonly rearTireRadiusM: number;
  readonly distanceM: number;
  readonly speedMps: number;
}
export function toVisualState(vehicle: ChassisDefinition, snapshot: VehicleSnapshot): VehicleVisualState {
  return {
    vehicleId: vehicle.id, visualAssetId: vehicle.visualAssetId, bodyStyle: vehicle.bodyStyle,
    lengthM: vehicle.lengthM, heightM: vehicle.heightM, wheelbaseM: vehicle.wheelbaseM,
    frontOverhangM: vehicle.frontOverhangM, frontTireRadiusM: vehicle.frontTireRadiusM, rearTireRadiusM: vehicle.rearTireRadiusM,
    distanceM: snapshot.distanceM, speedMps: snapshot.speedMps,
  };
}
export interface VehicleRenderer { render(state: VehicleVisualState): void; }

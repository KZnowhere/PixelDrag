import type { VehicleVisualState } from "./contracts";

/** Projection only. The simulation never consumes screen dimensions. */
export function projectVehicle(state: VehicleVisualState, originX: number, pixelsPerMeter: number) {
  if (!Number.isFinite(pixelsPerMeter) || pixelsPerMeter <= 0) {
    throw new RangeError("Invalid display scale");
  }
  const length = state.lengthM * pixelsPerMeter;
  const wheelbase = state.wheelbaseM * pixelsPerMeter;
  const x = originX + state.distanceM * pixelsPerMeter;
  return {
    x,
    length,
    rearAxleX: x + (length - wheelbase) / 2,
    frontAxleX: x + (length + wheelbase) / 2,
  };
}

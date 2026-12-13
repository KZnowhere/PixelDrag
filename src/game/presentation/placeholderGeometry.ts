import type { VehicleVisualState } from "./contracts";

/** Right-facing side view. Origin is rear extremity; front axle lies to its right. */
export function projectVehicle(state: VehicleVisualState, originX: number, pixelsPerMeter: number) {
  if (!Number.isFinite(pixelsPerMeter) || pixelsPerMeter <= 0) throw new RangeError("Invalid display scale");
  const length = state.lengthM * pixelsPerMeter;
  const x = originX + state.distanceM * pixelsPerMeter;
  const frontAxleX = x + length - state.frontOverhangM * pixelsPerMeter;
  return {
    x, length, height: state.heightM * pixelsPerMeter,
    rearAxleX: frontAxleX - state.wheelbaseM * pixelsPerMeter, frontAxleX,
    frontRadius: state.frontTireRadiusM * pixelsPerMeter, rearRadius: state.rearTireRadiusM * pixelsPerMeter,
  };
}

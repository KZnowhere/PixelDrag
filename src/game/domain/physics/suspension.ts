import { clamp } from "../powertrain/engine";
export interface Suspension {
  readonly springRateNm: number;
  readonly dampingNsM: number;
  readonly frontBrakeFraction: number;
  readonly maxBrakeTorqueNm: number;
}
export const roadSuspension: Suspension = Object.freeze({ springRateNm: 62000, dampingNsM: 4700, frontBrakeFraction: .63, maxBrakeTorqueNm: 6800 });
export interface Pitch { readonly transferTravelM: number; readonly travelRateMps: number; }
export const levelPitch: Pitch = Object.freeze({ transferTravelM: 0, travelRateMps: 0 });
export function stepSuspension(setup: Suspension, pitch: Pitch, transferN: number, massKg: number, dt: number): Pitch {
  const forceN = transferN - setup.springRateNm * pitch.transferTravelM - setup.dampingNsM * pitch.travelRateMps;
  const travelRateMps = pitch.travelRateMps + dt * forceN / (.45 * massKg);
  const free = pitch.transferTravelM + dt * travelRateMps;
  const transferTravelM = clamp(free, -.15, .15);
  return { transferTravelM, travelRateMps: free === transferTravelM ? travelRateMps : 0 };
}
export function axleBrakes(setup: Suspension, pedal: number, axles: "front" | "rear" | "both" = "both") {
  if (!Number.isFinite(pedal) || pedal < 0 || pedal > 1) throw new RangeError("Invalid brake input");
  const total = pedal * setup.maxBrakeTorqueNm;
  return { frontNm: axles === "rear" ? 0 : total * setup.frontBrakeFraction, rearNm: axles === "front" ? 0 : total * (1 - setup.frontBrakeFraction) };
}

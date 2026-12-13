import { clamp } from "../powertrain/engine";
import { advanceWheel, longitudinalSlip } from "./wheel";
export const compounds = {
  street: { mu: .88, optimumC: 38, wearRate: .8 },
  performance: { mu: .99, optimumC: 48, wearRate: 1.0 },
  sport: { mu: 1.09, optimumC: 58, wearRate: 1.1 },
  "semi-slick": { mu: 1.18, optimumC: 69, wearRate: 1.25 },
  radial: { mu: 1.35, optimumC: 76, wearRate: 1.4 },
  slick: { mu: 1.53, optimumC: 83, wearRate: 1.65 },
} as const;
export interface Tire {
  readonly compound: keyof typeof compounds;
  readonly widthMm: number;
  readonly aspectRatio: number;
  readonly rimInches: number;
  readonly pressureKpa: number;
}
export interface AxleState { readonly omega: number; readonly slip: number; readonly temperatureC: number; readonly wear: number; readonly slipPowerW?: number; }
export const coldAxle = (ambientC: number): AxleState => ({ omega: 0, slip: 0, temperatureC: ambientC, wear: 0, slipPowerW: 0 });
export function radiusM(tire: Tire) {
  if (![tire.widthMm, tire.aspectRatio, tire.rimInches, tire.pressureKpa].every(n => Number.isFinite(n) && n > 0) ||
      tire.aspectRatio > 1 || !(tire.compound in compounds)) throw new RangeError("Invalid tire specification");
  return tire.rimInches * .0254 / 2 + tire.widthMm / 1000 * tire.aspectRatio;
}
export function thermalGripFactor(tire: Tire, temperatureC: number) {
  const { optimumC } = compounds[tire.compound];
  return clamp(1 - Math.abs(temperatureC - optimumC) * (temperatureC > optimumC ? .012 : .005), .38, 1);
}
export function wearGripFactor(wear: number) { return 1 - .55 * clamp(wear, 0, 1); }
export function gripCoefficient(tire: Tire, state: AxleState, loadN: number) {
  const { mu } = compounds[tire.compound];
  const thermal = thermalGripFactor(tire, state.temperatureC);
  const pressure = clamp(1 - Math.abs(tire.pressureKpa - 205) * .0018, .55, 1);
  const loadFactor = clamp((Math.max(1, loadN) / (8000 * tire.widthMm / 235)) ** -.09, .82, 1.12);
  return mu * thermal * pressure * loadFactor * wearGripFactor(state.wear);
}

/** Contact impulse required to match tread and road speeds, bounded by axle grip. */
export function contactPatch(state: AxleState, tire: Tire, speedMps: number, massKg: number, inertiaKgM2: number,
    driveNm: number, brakeNm: number, gripN: number, ambientC: number, dt: number, surfaceC = ambientC) {
  const radius = radiusM(tire);
  const free = advanceWheel(state.omega, driveNm, 0, brakeNm, inertiaKgM2, dt);
  const locked = brakeNm > 0 && free === 0;
  const inverseMass = (locked ? 0 : radius ** 2 / inertiaKgM2) + 1 / massKg;
  const syncN = (free * radius - speedMps) / (dt * inverseMass);
  const forceN = clamp(syncN, -gripN, gripN);
  const omega = advanceWheel(state.omega, driveNm, forceN * radius, brakeNm, inertiaKgM2, dt);
  const slip = longitudinalSlip(omega, radius, speedMps + forceN * dt / massKg);
  const slipPowerW = Math.abs((omega * radius - speedMps - forceN * dt / massKg) * forceN);
  // Prototype blended thermal sink: ambient air dominates, contact surface contributes 20%.
  // Equal surface/ambient retains the original model and does not change slip work or wear.
  const thermalSinkC = ambientC + .2 * (surfaceC - ambientC);
  const temperatureC = state.temperatureC + dt * (slipPowerW / 18000 - (state.temperatureC - thermalSinkC) * (.012 + .0006 * Math.abs(speedMps)));
  const wear = clamp(state.wear + dt * slipPowerW * compounds[tire.compound].wearRate / 2.5e8, 0, 1);
  return { forceN, axle: { omega, slip, temperatureC, wear, slipPowerW } };
}

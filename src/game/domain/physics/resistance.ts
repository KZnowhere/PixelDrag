import { gravityMps2 } from "./loads";
export interface Road {
  readonly grip: number;
  readonly airDensityKgM3: number;
  readonly rollingCoefficient: number;
  readonly ambientC: number;
  readonly surfaceC?: number;
}
export const dryStrip: Road = Object.freeze({ grip: 1, airDensityKgM3: 1.225, rollingCoefficient: .013, ambientC: 20 });

export function resistanceN(speedMps: number, massKg: number, cdA: number, road: Road) {
  if (![speedMps, massKg, cdA, road.grip, road.airDensityKgM3, road.rollingCoefficient, road.ambientC, road.surfaceC ?? road.ambientC].every(Number.isFinite) ||
      massKg <= 0 || cdA <= 0 || road.grip < 0 || road.airDensityKgM3 <= 0 || road.rollingCoefficient < 0) throw new RangeError("Invalid road parameters");
  const drag = .5 * road.airDensityKgM3 * cdA * speedMps * Math.abs(speedMps);
  // Smooth the sign at walking speeds so passive resistance cannot start the car.
  const rolling = road.rollingCoefficient * massKg * gravityMps2 * Math.tanh(speedMps / .4);
  return drag + rolling;
}

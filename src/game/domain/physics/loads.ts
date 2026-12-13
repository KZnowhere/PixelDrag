import { clamp } from "../powertrain/engine";
export const gravityMps2 = 9.80665;

export function axleLoads(massKg: number, staticFrontFraction: number, wheelbaseM: number, cgHeightM: number, accelerationMps2: number) {
  if (![massKg, staticFrontFraction, wheelbaseM, cgHeightM, accelerationMps2].every(Number.isFinite) ||
      massKg <= 0 || wheelbaseM <= 0 || cgHeightM <= 0 || staticFrontFraction <= 0 || staticFrontFraction >= 1) {
    throw new RangeError("Invalid axle geometry");
  }
  const weightN = massKg * gravityMps2;
  const transferN = massKg * accelerationMps2 * cgHeightM / wheelbaseM;
  const frontN = clamp(weightN * staticFrontFraction - transferN, 0, weightN);
  return { frontN, rearN: weightN - frontN };
}

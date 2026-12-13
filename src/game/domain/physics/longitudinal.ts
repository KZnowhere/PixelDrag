export interface Motion {
  readonly distanceM: number;
  readonly speedMps: number;
  readonly accelerationMps2: number;
}
export const stationary: Motion = Object.freeze({ distanceM: 0, speedMps: 0, accelerationMps2: 0 });

/** Net force is signed in the direction of travel down the strip. */
export function advanceMotion(state: Motion, netForceN: number, massKg: number, dt: number): Motion {
  if (![netForceN, massKg, dt, state.distanceM, state.speedMps].every(Number.isFinite) || massKg <= 0 || dt <= 0 || dt > .1) {
    throw new RangeError("Invalid longitudinal step");
  }
  const accelerationMps2 = netForceN / massKg;
  const speedMps = state.speedMps + dt * accelerationMps2;
  return { accelerationMps2, speedMps, distanceM: state.distanceM + (state.speedMps + speedMps) * .5 * dt };
}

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

/** During controlled forward braking, integrate to the zero-speed crossing within the
 * substep instead of numerically reversing on a locked axle. Ordinary driving is unchanged. */
export function advanceBrakingMotion(state: Motion, netForceN: number, massKg: number, dt: number): Motion {
  const next = advanceMotion(state, netForceN, massKg, dt);
  if (state.speedMps < 0) return next; // never teleport an already reversing vehicle
  if (state.speedMps === 0) return { distanceM: state.distanceM, speedMps: 0, accelerationMps2: 0 };
  if (next.speedMps >= 0) return next;
  const stopTime = dt * state.speedMps / (state.speedMps - next.speedMps);
  return { distanceM: state.distanceM + .5 * state.speedMps * stopTime, speedMps: 0, accelerationMps2: 0 };
}

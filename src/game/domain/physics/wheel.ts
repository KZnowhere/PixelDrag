/** Combined rotating inertia for both wheels of an axle. */
export function advanceWheel(omega: number, driveNm: number, reactionNm: number, brakeNm: number, inertiaKgM2: number, dt: number) {
  if (![omega, driveNm, reactionNm, brakeNm, inertiaKgM2, dt].every(Number.isFinite) ||
      brakeNm < 0 || inertiaKgM2 <= 0 || dt <= 0 || dt > .1) throw new RangeError("Invalid wheel step");
  const free = omega + (driveNm - reactionNm) * dt / inertiaKgM2;
  const remaining = Math.abs(free) - brakeNm * dt / inertiaKgM2;
  return remaining <= 0 ? 0 : Math.sign(free) * remaining;
}

export function longitudinalSlip(omega: number, radiusM: number, speedMps: number) {
  const treadMps = omega * radiusM;
  return Math.max(-1, Math.min(1, (treadMps - speedMps) / Math.max(1, Math.abs(treadMps), Math.abs(speedMps))));
}

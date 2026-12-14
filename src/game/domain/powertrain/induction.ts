import type { EngineDefinition } from "../vehicles/definitions";

export const inductionResponse = {
  "naturally-aspirated": { onset: 0, full: 1, spoolS: .1 },
  turbocharged: { onset: .18, full: .57, spoolS: .55 },
  "variable-geometry-turbo": { onset: .12, full: .40, spoolS: .32 },
  "quick-vane-turbo": { onset: .10, full: .37, spoolS: .24 },
  "twin-turbo": { onset: .17, full: .54, spoolS: .42 },
  "sequential-turbo": { onset: .13, full: .48, spoolS: .35 },
  supercharged: { onset: 0, full: .65, spoolS: .06 },
  "compound-turbo": { onset: .22, full: .66, spoolS: .78 },
} as const;

export interface EcuMap {
  /** RPM bands are fractions of redline: idle, half-redline, redline. */
  readonly fuelLambda: readonly [number, number, number];
  readonly ignitionRetardDeg: readonly [number, number, number];
  readonly boostTargetPa: number;
  readonly revLimitRpm: number;
  readonly torqueLimitNm: number;
}

export function stockEcu(engine: EngineDefinition): EcuMap {
  const lambda = engine.fuel === "diesel" ? 1.4 : .90;
  return { fuelLambda: [lambda, lambda, lambda], ignitionRetardDeg: [0, 0, 0],
    boostTargetPa: engine.maxBoostPa, revLimitRpm: engine.limiterRpm, torqueLimitNm: 4000 };
}

function validateBand(values: readonly number[], min: number, max: number) {
  return values.length === 3 && Array.from(values).every(n => Number.isFinite(n) && n >= min && n <= max);
}

export function validateEcu(engine: EngineDefinition, ecu: EcuMap) {
  if (!validateBand(ecu.fuelLambda, .65, 2.2) || !validateBand(ecu.ignitionRetardDeg, 0, 25) ||
      !Number.isFinite(ecu.boostTargetPa) || ecu.boostTargetPa < 0 || ecu.boostTargetPa > engine.maxBoostPa ||
      !Number.isFinite(ecu.revLimitRpm) || ecu.revLimitRpm <= engine.idleRpm || ecu.revLimitRpm > engine.limiterRpm ||
      !Number.isFinite(ecu.torqueLimitNm) || ecu.torqueLimitNm <= 0) throw new RangeError("Invalid ECU map");
}

function interpolateBand(band: readonly number[], rpmFraction: number) {
  const position = Math.min(2, Math.max(0, rpmFraction * 2));
  const low = Math.min(1, Math.floor(position));
  return band[low] + (band[low + 1] - band[low]) * (position - low);
}

export function manifoldTargetPa(engine: EngineDefinition, rpm: number, throttle: number, boostTargetPa: number) {
  const { onset, full } = inductionResponse[engine.induction];
  const flow = Math.min(1, Math.max(0, (rpm / engine.redlineRpm - onset) / (full - onset)));
  return engine.induction === "naturally-aspirated" ? 0 : boostTargetPa * flow * throttle;
}

export function spoolBoostPa(engine: EngineDefinition, currentPa: number, targetPa: number, dt: number) {
  const timeS = targetPa < currentPa ? .12 : inductionResponse[engine.induction].spoolS;
  return currentPa + (targetPa - currentPa) * -Math.expm1(-dt / timeS);
}

/** Atmospheric torque already includes baseline VE. Only the additional charge is scaled. */
export function chargeFactor(engine: EngineDefinition, ecu: EcuMap, rpm: number, boostPa: number) {
  const band = rpm / engine.redlineRpm;
  const lambda = interpolateBand(ecu.fuelLambda, band);
  const target = engine.fuel === "diesel" ? 1.4 : .90;
  const fuelEfficiency = Math.exp(-2 * (lambda - target) ** 2);
  const timingEfficiency = 1 - .011 * interpolateBand(ecu.ignitionRetardDeg, band);
  const blowerEfficiency = engine.induction === "supercharged" ? .86 : 1;
  return (1 + boostPa / 101325 * engine.volumetricEfficiency * blowerEfficiency) * fuelEfficiency * timingEfficiency;
}

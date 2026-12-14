import { chargeFactor, inductionResponse, manifoldTargetPa, spoolBoostPa, stockEcu, validateEcu, type EcuMap } from "./induction";
import type { EngineDefinition } from "../vehicles/definitions";

export type TorquePoint = readonly [rpm: number, torqueNm: number];
export interface EngineCalibration {
  readonly coolingFactor?:number;
  /** Four-stroke diesel rail delivery, per firing and aggregate pump supply. */
  readonly injectionMg?: number;
  readonly pumpGramsPerS?: number;
  readonly maxBoostPa: number;
  /** Net full-load torque at atmospheric manifold pressure. */
  readonly torqueCurve: readonly TorquePoint[];
  readonly inertiaKgM2: number;
  readonly frictionNm: number;
  readonly throttleTimeS: number;
  readonly compressionRatio: number;
  readonly volumetricEfficiency: number;
  readonly reliability: number;
}

export const radiansPerSecondPerRpm = Math.PI / 30;
export const wattsPerHorsepower = 745.699872;
export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function validateCalibration(engine: EngineDefinition) {
  if (engine.injectionMg !== undefined || engine.pumpGramsPerS !== undefined) {
    if (engine.fuel !== "diesel" || ![engine.injectionMg, engine.pumpGramsPerS].every(n =>
      n !== undefined && Number.isFinite(n) && n > 0)) throw new RangeError("Invalid fuel delivery");
  }
  if (!Object.prototype.hasOwnProperty.call(inductionResponse, engine.induction) ||
      !Number.isFinite(engine.maxBoostPa) || engine.maxBoostPa < 0 || engine.maxBoostPa > 500000 ||
      ((engine.induction === "naturally-aspirated") !== (engine.maxBoostPa === 0))) throw new RangeError("Invalid induction definition");
  const { torqueCurve: curve } = engine;
  if (!Array.isArray(curve) || curve.length < 2 || curve[0][0] > engine.idleRpm ||
      curve[curve.length - 1][0] < engine.limiterRpm ||
      !Array.from(curve).every((point, i) => Array.isArray(point) && point.length === 2 &&
        point.every(n => Number.isFinite(n) && n >= 0) && (!i || point[0] > curve[i - 1][0]))) {
    throw new RangeError("Invalid torque curve");
  }
  if (![engine.inertiaKgM2, engine.frictionNm, engine.throttleTimeS, engine.compressionRatio,
        engine.volumetricEfficiency, engine.reliability].every(n => Number.isFinite(n) && n > 0) ||
      engine.reliability > 1 || engine.volumetricEfficiency > 2 || engine.compressionRatio <= 1) {
    throw new RangeError("Invalid engine calibration");
  }
}

export function torqueAtRpm(curve: readonly TorquePoint[], rpm: number): number {
  if (!Number.isFinite(rpm)) throw new RangeError("Invalid RPM");
  const first = curve[0];
  if (rpm <= first[0]) return first[1];
  for (let i = 1; i < curve.length; i++) {
    const [end, endTorque] = curve[i];
    if (rpm <= end) {
      const [start, startTorque] = curve[i - 1];
      return startTorque + (endTorque - startTorque) * (rpm - start) / (end - start);
    }
  }
  return curve[curve.length - 1][1];
}

export function crankPowerW(torqueNm: number, rpm: number) {
  return torqueNm * rpm * radiansPerSecondPerRpm;
}

/** The dyno, fitment checks and live engine use the same charge and fuel limits. */
export function fullLoadTorque(engine: EngineDefinition, ecu: EcuMap, rpm: number, boostPa: number) {
  const airTorque = torqueAtRpm(engine.torqueCurve, rpm) * chargeFactor(engine, ecu, rpm, boostPa);
  if (engine.injectionMg === undefined || engine.pumpGramsPerS === undefined) return airTorque;
  const firingsPerS = rpm * engine.cylinders / 120;
  const doseMg = Math.min(engine.injectionMg, engine.pumpGramsPerS * 1000 / firingsPerS);
  // 42.6 J/mg lower heating value, estimated 40% brake efficiency, two revolutions per cycle.
  const fuelTorque = doseMg * engine.cylinders * 42.6 * .4 / (4 * Math.PI);
  return Math.min(airTorque, fuelTorque);
}

export interface EngineState {
  readonly rpm: number;
  readonly throttle: number;
  readonly torqueNm: number;
  readonly boostPa: number;
  readonly powerW: number;
  readonly temperatureC: number;
  readonly condition: number;
}

export function idleEngine(engine: EngineDefinition, ambientC = 20): EngineState {
  if (!Number.isFinite(ambientC)) throw new RangeError("Invalid ambient temperature");
  return { rpm: engine.idleRpm, throttle: 0, torqueNm: 0, boostPa: 0, powerW: 0, temperatureC: ambientC, condition: 1 };
}

export interface EngineInput {
  readonly shiftTarget?:number;
  readonly nitrous?:boolean;
  readonly throttle: number;
  /** Positive load resists crankshaft rotation. Negative load represents backdrive. */
  readonly ecu?: EcuMap;
  readonly loadNm: number;
  readonly ambientC?: number;
  readonly damageEnabled?: boolean;
  readonly thermalProtection?: boolean;
}

export function stepEngine(engine: EngineDefinition, state: EngineState, input: EngineInput, dt: number): EngineState {
  const ambient = input.ambientC ?? 20;
  if (![dt, input.throttle, input.loadNm, ambient].every(Number.isFinite) || dt <= 0 || dt > .1 ||
      input.throttle < 0 || input.throttle > 1) throw new RangeError("Invalid engine step");
  const ecu = input.ecu ?? stockEcu(engine);
  if (input.ecu) validateEcu(engine, ecu);
  const throttle = state.throttle + (input.throttle - state.throttle) * -Math.expm1(-dt / engine.throttleTimeS);
  const friction = engine.frictionNm * (.5 + state.rpm / engine.redlineRpm);
  const protection = input.thermalProtection === false ? 1 : clamp((145 - state.temperatureC) / 25, .25, 1);
  const targetPa = manifoldTargetPa(engine, state.rpm, throttle, ecu.boostTargetPa);
  const boostPa = spoolBoostPa(engine, state.boostPa, targetPa, dt);
  const available = fullLoadTorque(engine, ecu, state.rpm, boostPa) * (input.nitrous&&engine.fuel==="petrol"?1.18:1);
  const combustion = state.rpm >= ecu.revLimitRpm ? 0 :
    (Math.min(ecu.torqueLimitNm, available) + friction) * throttle * state.condition * protection;
  const torqueNm = combustion - friction;
  const acceleration = (torqueNm - input.loadNm) / engine.inertiaKgM2;
  const rpm = clamp(state.rpm + acceleration * dt / radiansPerSecondPerRpm, engine.idleRpm, engine.limiterRpm);
  const heatW = Math.max(0, crankPowerW(combustion, state.rpm));
  const temperatureC = state.temperatureC + dt * (heatW / 100000 - (state.temperatureC - ambient) * (engine.coolingFactor??1) / 105);
  const condition = input.damageEnabled ? Math.max(0, state.condition - Math.max(0, temperatureC - 130) * dt / (8000 * engine.reliability)) : state.condition;
  return { rpm, throttle, boostPa, torqueNm, powerW: crankPowerW(torqueNm, rpm), temperatureC, condition };
}

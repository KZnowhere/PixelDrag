import type { vehicleRegistry } from "../vehicles/catalog";
import { clamp, crankPowerW, idleEngine, radiansPerSecondPerRpm, stepEngine, type EngineInput, type EngineState } from "./engine";
import { splitAxleTorque } from "./drivetrain";
import { advanceGearbox, neutralGear, transmitTorque, type GearboxState } from "./transmission";

export type Powertrain = ReturnType<typeof vehicleRegistry.resolveConfiguration>;
export interface PowertrainState {
  readonly engine: EngineState;
  readonly gearbox: GearboxState;
  readonly frontNm: number;
  readonly rearNm: number;
}
export interface Pedals {
  readonly throttle: number;
  readonly brake: number;
  readonly clutch: number;
  readonly shifts: readonly ("shiftUp" | "shiftDown")[];
}
/** Empty telemetry for an unoccupied bay. No engine definition or simulation is instantiated. */
export function emptyPowertrain(ambientC = 20): PowertrainState {
  return Object.freeze({ engine: Object.freeze({ rpm: 0, throttle: 0, torqueNm: 0, boostPa: 0,
    powerW: 0, temperatureC: ambientC, condition: 0 }), gearbox: neutralGear, frontNm: 0, rearNm: 0 });
}
export function parkedPowertrain(car: Powertrain, ambientC = 20): PowertrainState {
  return Object.freeze({ engine: Object.freeze(idleEngine(car.engine, ambientC)), gearbox: neutralGear, frontNm: 0, rearNm: 0 });
}

export function stepPowertrain(car: Powertrain, state: PowertrainState, input: Pedals, frontOmega: number, rearOmega: number,
    dt: number, automatic = false, controls: Omit<EngineInput, "loadNm" | "throttle"> = {}, roadOmega?: number): PowertrainState {
  const wheelOmega = frontOmega * car.drive.frontFraction + rearOmega * (1 - car.drive.frontFraction);
  const gearbox = advanceGearbox(car.transmission, car.engine, state.gearbox, {
    rpm: state.engine.rpm, wheelOmega, roadOmega, clutchPedal: input.clutch, automatic, shifts: input.shifts,
    shiftRpm: controls.shiftTarget??Math.min(controls.ecu?.revLimitRpm ?? car.engine.limiterRpm, car.engine.redlineRpm) * .96,
  }, dt);
  const free = stepEngine(car.engine, state.engine, { ...controls, throttle: gearbox.shiftRemainingS > 0 && automatic ? 0 : input.throttle, loadNm: 0 }, dt);
  const shaft = transmitTorque(car.transmission, gearbox, state.engine.rpm, wheelOmega, input.clutch);
  // The idle-speed floor must not supply free torque to a stationary driven axle.
  const flywheelReserve = (state.engine.rpm - car.engine.idleRpm) * radiansPerSecondPerRpm * car.engine.inertiaKgM2 / dt;
  const loadNm = Math.min(shaft.crankLoadNm, Math.max(0, free.torqueNm + flywheelReserve));
  const output = shaft.crankLoadNm === 0 ? 0 : shaft.outputNm * loadNm / shaft.crankLoadNm;
  const rpm = clamp(state.engine.rpm + (free.torqueNm - loadNm) * dt / (radiansPerSecondPerRpm * car.engine.inertiaKgM2),
    car.engine.idleRpm, car.engine.limiterRpm);
  const engine = Object.freeze({ ...free, rpm, powerW: crankPowerW(free.torqueNm, rpm) });
  return Object.freeze({ engine, gearbox: Object.freeze(gearbox), ...splitAxleTorque(car.drive, output, frontOmega, rearOmega) });
}

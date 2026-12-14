import type { EngineDefinition, TransmissionDefinition } from "../vehicles/definitions";
import { clamp, radiansPerSecondPerRpm } from "./engine";

export const gearboxKinds = ["manual", "automatic", "dual-clutch", "sequential", "drag-automatic"] as const;
export type GearboxKind = typeof gearboxKinds[number];
export interface GearboxState {
  readonly gear: number;
  readonly shiftRemainingS: number;
  readonly missed: boolean;
}
export const neutralGear: GearboxState = Object.freeze({ gear: 0, shiftRemainingS: 0, missed: false });
export const ratioInGear = (box: TransmissionDefinition, gear: number) => {
  if (!Number.isInteger(gear) || gear < -1 || gear > box.forwardRatios.length) throw new RangeError("Invalid gear");
  return gear === 0 ? 0 : (gear === -1 ? box.reverseRatio : box.forwardRatios[gear-1]) * box.finalDriveRatio;
};

export interface GearboxInput {
  readonly rpm: number;
  readonly wheelOmega: number;
  readonly roadOmega?: number;
  readonly clutchPedal: number;
  readonly automatic: boolean;
  readonly shifts: readonly ("shiftUp" | "shiftDown")[];
  readonly shiftRpm: number;
}

export function advanceGearbox(box: TransmissionDefinition, engine: EngineDefinition, state: GearboxState, input: GearboxInput, dt: number): GearboxState {
  if (![input.rpm, input.wheelOmega, input.clutchPedal, input.shiftRpm, dt].every(Number.isFinite) ||
      dt <= 0 || dt > .1 || input.clutchPedal < 0 || input.clutchPedal > 1 || input.shiftRpm <= engine.idleRpm) throw new RangeError("Invalid shift input");
  if (state.shiftRemainingS > 0) return { ...state, shiftRemainingS: Math.max(0, state.shiftRemainingS - dt) };
  let next = state.gear;
  if (input.automatic) {
    const road = box.roadSpeedSensor ? input.roadOmega : undefined;
    const shiftOmega = Math.min(input.wheelOmega, road ?? Infinity);
    // Hold the current gear while the driven axle runs ahead of road speed.
    const synced = (road === undefined ? .83 : .92) * input.shiftRpm * radiansPerSecondPerRpm;
    if (next <= 0) next = 1;
    else if (input.rpm >= input.shiftRpm &&
        shiftOmega * ratioInGear(box, next) >= synced) next++;
    else if (next > 1 && input.rpm < input.shiftRpm * .48) next--;
  } else if (input.shifts.length) {
    next += input.shifts[0] === "shiftUp" ? 1 : -1;
  }
  next = clamp(next, -1, box.forwardRatios.length);
  if (next === state.gear) return state;
  const wheelRpm = input.wheelOmega / radiansPerSecondPerRpm;
  const unsafe = wheelRpm * ratioInGear(box, next) > engine.limiterRpm ||
    (next === -1 && wheelRpm > 30) || (next > 0 && wheelRpm < -30);
  const missedClutch = !input.automatic && box.kind === "manual" && input.clutchPedal < .65;
  if (unsafe || missedClutch) return { ...state, missed: true };
  return { gear: next, shiftRemainingS: box.shiftTimeS, missed: false };
}

export function transmitTorque(box: TransmissionDefinition, state: GearboxState, engineRpm: number, wheelOmega: number, clutchPedal: number) {
  const ratio = ratioInGear(box, state.gear);
  if (ratio === 0 || state.shiftRemainingS > 0) return { crankLoadNm: 0, outputNm: 0, slipRadS: 0 };
  const converter = box.kind === "automatic" || box.kind === "drag-automatic";
  const pumpOmega = engineRpm * radiansPerSecondPerRpm;
  const turbineOmega = wheelOmega * ratio;
  const slipRadS = pumpOmega - turbineOmega;
  const engagement = 1 - clamp(clutchPedal, 0, 1);
  const capacity = box.capacityNm * engagement;
  const crankLoadNm = clamp(slipRadS * (box.couplingNmS ?? (converter ? 1.5 : 4)) * engagement, -capacity, capacity);
  const speedRatio = clamp(turbineOmega / Math.max(1, pumpOmega), 0, 1);
  const multiplication = converter && crankLoadNm > 0 ? 1 + (box.stallMultiplier - 1) * (1 - speedRatio) : 1;
  return { crankLoadNm, outputNm: crankLoadNm * ratio * box.efficiency * multiplication, slipRadS };
}

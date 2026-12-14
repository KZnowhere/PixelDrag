import type { GameState } from "./runtime";
import type { InputFrame } from "./input/controller";
import { holdPedals } from "../domain/ai/launch";
import { stagingPosition } from "../domain/burnout/staging";

export interface Assists {
  autoClutch?:boolean;
  stage: boolean;
  automatic: boolean;
}
/** Produce pedal commands only. The fixed-step gearbox, beams and race clock remain authoritative. */
export function assist(s: GameState, raw: InputFrame, preferences: Assists): InputFrame {
  if(preferences.autoClutch && (raw.shifts.length || s.powertrain.gearbox.shiftRemainingS>0))raw={...raw,clutch:1};
  if (!preferences.stage) return raw;
  const { gear, shiftRemainingS } = s.powertrain.gearbox;
  const first: InputFrame = {
    ...holdPedals,
    shifts: shiftRemainingS > 0 || gear === 1 ? [] : [gear > 1 ? "shiftDown" : "shiftUp"],
  };
  if (s.burnout.phase === "active")
    return gear !== 1 || shiftRemainingS > 0 ? first : { ...raw, brake: 1, clutch: raw.throttle ? raw.clutch : 1 };
  if (["approach", "pre-stage", "staged"].includes(s.staging.phase)) {
    if (gear !== 1 || shiftRemainingS > 0) return first;
    const offset = stagingPosition(s.staging, s.vehicle.distanceM);
    return offset >= 0.64 || s.vehicle.speedMps > 0.35
      ? holdPedals
      : { throttle: 1, clutch: 0, brake: 0, shifts: [] };
  }
  if (s.staging.phase === "ready") {
    if (s.tree.phase === "idle" || (!raw.throttle && !raw.shifts.length))
      return { ...holdPedals, throttle: raw.throttle };
  }
  return raw;
}

import type { EngineDefinition } from "../vehicles/definitions";
import type { PowertrainState } from "../powertrain/assembly";
import type { DriverInput, PhysicsState } from "../physics/vehicle";
import { stockEcu } from "../powertrain/induction";
import { REST_SPEED_MPS, REST_WHEEL_RAD_S, type BurnoutState } from "./session";

export const PRE_STAGE_M = .3;
export const STAGE_M = .6;
export const STAGE_END_M = .95;
export const STAGING_LIMIT_TICKS = 1800;
export const PRACTICE_LIMIT_TICKS = 180;
export type StagePhase = "idle" | "approach" | "pre-stage" | "staged" | "ready" | "launched" | "handedOff" | "completed" | "cancelled";
export type StageReason = "overshoot" | "leftStage" | "timeout" | "pause" | "visibility" | "timeDropped" | "cancelled" | "practiceLimit";
export interface StagingState {
  readonly phase: StagePhase;
  readonly originM: number;
  readonly elapsedTicks: number;
  readonly launchTicks: number;
  readonly limiterEnabled: boolean;
  readonly targetRpm: number;
  readonly reason: StageReason | null;
}
export const idleStaging: StagingState = Object.freeze({phase:"idle",originM:0,elapsedTicks:0,launchTicks:0,limiterEnabled:false,targetRpm:0,reason:null});
export const isStagingOpen = (s: StagingState) => ["approach","pre-stage","staged","ready","launched"].includes(s.phase);
export function launchRpmRange(engine: EngineDefinition) {
  return { min: Math.ceil(engine.idleRpm + 100), max: Math.floor(engine.redlineRpm) };
}
export function beginStaging(burnout: BurnoutState, stage: StagingState, distanceM: number, engine: EngineDefinition): StagingState {
  if (stage.phase !== "idle" || (burnout.phase !== "completed" && burnout.phase !== "skipped")) return stage;
  const {min,max}=launchRpmRange(engine);
  return Object.freeze({...idleStaging,phase:"approach",originM:distanceM,targetRpm:Math.max(min,Math.min(max,Math.round(engine.redlineRpm*.55)))});
}
export function configureLaunch(stage: StagingState, engine: EngineDefinition, enabled: boolean, rpm: number): StagingState {
  if (!isStagingOpen(stage) || stage.phase === "launched") return stage;
  const {min,max}=launchRpmRange(engine);
  if(typeof enabled!=="boolean" || !Number.isInteger(rpm) || rpm<min || rpm>max) throw new RangeError("Invalid launch RPM");
  return Object.freeze({...stage,limiterEnabled:enabled,targetRpm:rpm});
}
export function stagingPosition(stage: StagingState, distanceM: number) { return distanceM-stage.originM; }
export function inStageZone(stage: StagingState, vehicle: PhysicsState) {
  const offset=stagingPosition(stage,vehicle.distanceM);
  return offset>=STAGE_M && offset<=STAGE_END_M;
}
export function canReady(stage: StagingState, vehicle: PhysicsState, powertrain: PowertrainState) {
  return (stage.phase==="staged" || stage.phase==="ready") && inStageZone(stage,vehicle) &&
    Math.abs(vehicle.speedMps)<=REST_SPEED_MPS && Math.abs(vehicle.front.omega)<=REST_WHEEL_RAD_S &&
    Math.abs(vehicle.rear.omega)<=REST_WHEEL_RAD_S && powertrain.gearbox.gear===1 && powertrain.gearbox.shiftRemainingS===0;
}
export function armStaging(stage: StagingState, vehicle: PhysicsState, powertrain: PowertrainState): StagingState {
  return stage.phase==="staged" && canReady(stage,vehicle,powertrain) ? Object.freeze({...stage,phase:"ready"}) : stage;
}
export function releasePractice(stage: StagingState, vehicle: PhysicsState, powertrain: PowertrainState): StagingState {
  return stage.phase==="ready" && canReady(stage,vehicle,powertrain) ? Object.freeze({...stage,phase:"launched",launchTicks:0}) : stage;
}
export function cancelStaging(stage: StagingState, reason: StageReason): StagingState {
  return isStagingOpen(stage) ? Object.freeze({...stage,phase:"cancelled",reason}) : stage;
}
/** Track actual displacement; no position snapping, forced wheel lock or teleportation. */
export function stepStaging(stage: StagingState, vehicle: PhysicsState, powertrain: PowertrainState): StagingState {
  if(!isStagingOpen(stage))return stage;
  if(stage.phase==="launched"){
    const launchTicks=stage.launchTicks+1;
    return Object.freeze({...stage,launchTicks,phase:launchTicks>=PRACTICE_LIMIT_TICKS?"completed":"launched",reason:launchTicks>=PRACTICE_LIMIT_TICKS?"practiceLimit":null});
  }
  const next={...stage,elapsedTicks:stage.elapsedTicks+1};
  if(next.elapsedTicks>=STAGING_LIMIT_TICKS)return cancelStaging(next,"timeout");
  const offset=stagingPosition(stage,vehicle.distanceM);
  if(offset>STAGE_END_M)return cancelStaging(next,"overshoot");
  if(stage.phase==="ready"){
    return canReady(stage,vehicle,powertrain) ? Object.freeze(next) : cancelStaging(next,"leftStage");
  }
  return Object.freeze({...next,phase:offset>=STAGE_M?"staged":offset>=PRE_STAGE_M?"pre-stage":"approach"});
}
/** Two-step prototype uses the existing ECU combustion cutoff; it does not clamp RPM or add torque.
 * Enabled only when ready; practice release restores the stock map. */
export function stagingDriverInput(stage: StagingState, engine: EngineDefinition, input: DriverInput): DriverInput {
  if(stage.phase!=="ready" || !stage.limiterEnabled)return input;
  const ecu=input.engineControls?.ecu??stockEcu(engine);
  return {...input,engineControls:{...input.engineControls,ecu:{...ecu,revLimitRpm:Math.min(ecu.revLimitRpm,stage.targetRpm)}}};
}

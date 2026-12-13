import type { PhysicsState } from "../physics/vehicle";
import type { PowertrainState } from "../powertrain/assembly";
import type { Road } from "../physics/resistance";
import type { VehicleConfiguration } from "../vehicles/definitions";
import type { BurnoutState } from "./session";
import { STAGE_END_M, type StagingState } from "./staging";
import { TREE_STEP_MS, treeSchedules, type TreeState } from "./tree";

export type LaunchPurpose = "practice" | "race";
export type HandoffReason = "falseStart" | "leftStage" | "invalidGear" | "timeout" | "pause" | "visibility" | "timeDropped" | "frameDelay" | "cancelled" | "previewStopped" | "raceFinished" | "raceTimeout";
/** The boundary is the first fixed-tick snapshot after a valid physical beam crossing.
 * Departure time is interpolated; the captured vehicle is NOT rewound to that instant. */
export interface RaceStart {
  readonly configuration: VehicleConfiguration;
  readonly road: Road;
  readonly burnout: BurnoutState;
  readonly treeMode: TreeState["mode"];
  readonly reactionMs: number;
  readonly greenElapsedMs: number;
  readonly departureElapsedMs: number;
  readonly snapshotTick: number;
  readonly snapshotElapsedMs: number;
  readonly startBeamM: number;
  readonly distanceAfterBeamM: number;
  readonly vehicle: PhysicsState;
  readonly powertrain: PowertrainState;
}
export type RaceHandoff =
  | Readonly<{phase:"idle"}>
  | Readonly<{phase:"awaitingLaunch"}>
  | Readonly<{phase:"active"; start:RaceStart}>
  | Readonly<{phase:"invalid"; reason:HandoffReason; reactionMs:number|null}>
  | Readonly<{phase:"stopped"; start:RaceStart; reason:HandoffReason}>;
export const idleRaceHandoff: RaceHandoff=Object.freeze({phase:"idle"});
export const isRaceHandoffOpen=(state:RaceHandoff)=>state.phase==="awaitingLaunch"||state.phase==="active";
export function beginRaceHandoff(state:RaceHandoff):RaceHandoff{
  return state.phase==="idle"?Object.freeze({phase:"awaitingLaunch"}):state;
}
export function interruptRaceHandoff(state:RaceHandoff,reason:HandoffReason):RaceHandoff{
  if(state.phase==="awaitingLaunch")return Object.freeze({phase:"invalid",reason,reactionMs:null});
  if(state.phase==="active")return Object.freeze({phase:"stopped",start:state.start,reason});
  return state;
}
export interface LaunchSnapshot {
  readonly configuration: VehicleConfiguration;
  readonly road:Road;
  readonly burnout:BurnoutState;
  readonly staging:StagingState;
  readonly tick:number;
  readonly vehicle:PhysicsState;
  readonly powertrain:PowertrainState;
}
/** Only consumes the authoritative tree transition produced by the same physics tick. */
export function resolveRaceHandoff(state:RaceHandoff,tree:TreeState,snapshot:LaunchSnapshot):RaceHandoff{
  if(state.phase!=="awaitingLaunch")return state;
  if(tree.phase==="red"||tree.phase==="cancelled")
    return Object.freeze({phase:"invalid",reason:tree.reason??"cancelled",reactionMs:tree.reactionMs});
  if(tree.phase!=="launched")return state;
  const {tick,configuration,road,burnout,staging,vehicle,powertrain}=snapshot;
  const reactionMs=tree.reactionMs;
  const startBeamM=staging.originM+STAGE_END_M;
  const snapshotElapsedMs=tick*TREE_STEP_MS;
  const greenElapsedMs=(tick-tree.elapsedTicks+treeSchedules[tree.mode].greenTick)*TREE_STEP_MS;
  if(reactionMs===null||!Number.isFinite(reactionMs)||reactionMs<0||!Number.isFinite(vehicle.distanceM)||vehicle.distanceM<=startBeamM||
    !Number.isSafeInteger(tick)||tick<tree.elapsedTicks||staging.phase!=="ready"||
    (burnout.phase!=="completed"&&burnout.phase!=="skipped")||
    greenElapsedMs+reactionMs>snapshotElapsedMs+1e-6){
    return Object.freeze({phase:"invalid",reason:"cancelled",reactionMs:null});
  }
  const start:RaceStart=Object.freeze({configuration,road,burnout,treeMode:tree.mode,reactionMs,greenElapsedMs,
    departureElapsedMs:greenElapsedMs+reactionMs,snapshotTick:tick,snapshotElapsedMs,startBeamM,
    distanceAfterBeamM:vehicle.distanceM-startBeamM,vehicle,powertrain});
  return Object.freeze({phase:"active",start});
}

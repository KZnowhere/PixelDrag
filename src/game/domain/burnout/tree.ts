import { STAGE_M, STAGE_END_M } from "./staging";

export type TreeMode = "sportsman" | "pro";
export type TreePhase = "idle" | "countdown" | "green" | "launched" | "red" | "cancelled";
export type TreeCancelReason = "leftStage" | "invalidGear" | "timeout" | "pause" | "visibility" | "timeDropped" | "frameDelay" | "cancelled";
export interface TreeState {
  readonly mode: TreeMode;
  readonly phase: TreePhase;
  readonly elapsedTicks: number;
  readonly reactionMs: number | null;
  readonly reason: TreeCancelReason | "falseStart" | null;
}
export const TREE_HZ = 60;
export const TREE_STEP_MS = 1000 / TREE_HZ;
export const TREE_RESPONSE_TICKS = 300;
export const TREE_MAX_FRAME_MS = 100;
export const treeSchedules = Object.freeze({
  sportsman: Object.freeze({ amberTicks: Object.freeze([30,60,90]), greenTick:120 }),
  pro: Object.freeze({ amberTicks: Object.freeze([30,30,30]), greenTick:54 }),
});
export const idleTree: TreeState = Object.freeze({mode:"sportsman",phase:"idle",elapsedTicks:0,reactionMs:null,reason:null});
export const isTreeWaiting = (tree: TreeState) => tree.phase==="countdown" || tree.phase==="green";
export function startTree(mode: TreeMode): TreeState {
  if(mode!=="sportsman" && mode!=="pro")throw new RangeError("Invalid tree mode");
  return Object.freeze({...idleTree,mode,phase:"countdown"});
}
export function cancelTree(tree: TreeState, reason: TreeCancelReason): TreeState {
  return isTreeWaiting(tree) ? Object.freeze({...tree,phase:"cancelled",reason,reactionMs:null}) : tree;
}
/** Measure actual forward departure at the prototype stage beam. Green occurs at an exact tick boundary.
 * Interpolation estimates sub-tick crossing, not sub-tick input timing. */
export function stepTree(tree: TreeState, beforeM: number, afterM: number, validGear: boolean): TreeState {
  if(!isTreeWaiting(tree))return tree;
  const elapsedTicks=tree.elapsedTicks+1;
  const next={...tree,elapsedTicks};
  if(!validGear)return cancelTree(next,"invalidGear");
  if(!Number.isFinite(beforeM)||!Number.isFinite(afterM)||beforeM<STAGE_M||beforeM>STAGE_END_M||afterM<STAGE_M)return cancelTree(next,"leftStage");
  const greenTick=treeSchedules[tree.mode].greenTick;
  if(afterM>STAGE_END_M && afterM>beforeM){
    const crossingTick=tree.elapsedTicks+(STAGE_END_M-beforeM)/(afterM-beforeM);
    const reactionMs=(crossingTick-greenTick)*TREE_STEP_MS;
    if(crossingTick>greenTick+TREE_RESPONSE_TICKS)return cancelTree(next,"timeout");
    return Object.freeze({...next,phase:reactionMs<0?"red":"launched",reactionMs,reason:reactionMs<0?"falseStart":null});
  }
  if(elapsedTicks>=greenTick+TREE_RESPONSE_TICKS)return cancelTree(next,"timeout");
  return Object.freeze({...next,phase:elapsedTicks>=greenTick?"green":"countdown"});
}
export function treeLights(tree: TreeState) {
  const schedule=treeSchedules[tree.mode];
  const amber=schedule.amberTicks.map((tick,i)=>tree.phase==="countdown" && tree.elapsedTicks>=tick && tree.elapsedTicks<(tree.mode==="pro"?schedule.greenTick:(schedule.amberTicks[i+1]??schedule.greenTick)));
  return Object.freeze({amber:Object.freeze(amber),green:tree.phase==="green"||tree.phase==="launched",red:tree.phase==="red"});
}

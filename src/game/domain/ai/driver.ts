import type { Pedals } from "../powertrain/assembly";
import type { RaceDistanceId } from "../racing/distances";
import type { TrackId } from "../racing/tracks";
import type { TreePhase } from "../burnout/tree";
import { nextDriverRandom,validateDriverSeed } from "./random";

export type DriverPhase="freeDrive"|"burnout"|"staging"|"awaitingLaunch"|"racing";
export interface DriverObservation {
  readonly tick:number;
  readonly phase:DriverPhase;
  readonly treePhase:TreePhase;
  readonly trackId:TrackId;
  readonly distanceId:RaceDistanceId;
  readonly distanceM:number;
  readonly speedMps:number;
  readonly accelerationMps2:number;
  readonly rpm:number;
  readonly idleRpm:number;
  readonly redlineRpm:number;
  readonly limiterRpm:number;
  readonly gear:number;
  readonly forwardGears:number;
  readonly shiftRemainingS:number;
  readonly boostPa:number;
  readonly engineTempC:number;
  readonly frontDriveFraction:number;
  readonly drivenWheelOmega:number;
  readonly frontSlip:number;
  readonly rearSlip:number;
  readonly frontTempC:number;
  readonly rearTempC:number;
  readonly frontWear:number;
  readonly rearWear:number;
}
export interface DriverState {
  readonly tick:number;
  readonly seed:number;
}
/** Policies are pure functions of observations and the deterministic random draw.
 * They can request pedals and one shift edge, never a physical state or result. */
export type DriverPolicy=(observation:Readonly<DriverObservation>,random:number)=>Pedals;
export const neutralDriver:DriverPolicy=()=>({throttle:0,brake:1,clutch:1,shifts:[]});
export function createDriverState(seed:number):DriverState {
  return Object.freeze({tick:0,seed:validateDriverSeed(seed)});
}
export function validateDriverCommand(command:Pedals):Pedals {
  if(!command||![command.throttle,command.brake,command.clutch].every(n=>Number.isFinite(n)&&n>=0&&n<=1)
      ||!Array.isArray(command.shifts)||command.shifts.length>1
      ||Array.from(command.shifts).some(s=>s!=="shiftUp"&&s!=="shiftDown"))
    throw new RangeError("Invalid AI pedal command");
  // Copy only the public command fields; runtime-only controls cannot pass this boundary.
  return Object.freeze({throttle:command.throttle,brake:command.brake,clutch:command.clutch,
    shifts:Object.freeze([...command.shifts])});
}
export function decideDriver(state:DriverState,observation:DriverObservation,policy:DriverPolicy) {
  if(!Number.isSafeInteger(state.tick)||state.tick<0||state.tick>=Number.MAX_SAFE_INTEGER||observation.tick!==state.tick)
    throw new RangeError("AI decision tick mismatch");
  const random=nextDriverRandom(state.seed);
  const input=validateDriverCommand(policy(Object.freeze({...observation}),random.value));
  return Object.freeze({state:Object.freeze({tick:state.tick+1,seed:random.seed}),input});
}

import type {PhysicsState} from "../physics/vehicle";
import type {PowertrainState} from "../powertrain/assembly";
export const SAMPLE_EVERY_TICKS=6;
export const MAX_SAMPLES=1802; // 180 seconds at 10 Hz plus boundary samples
export const MAX_SHIFT_EVENTS=512;
export interface RaceSample{
  readonly etMs:number;readonly distanceM:number;readonly speedMps:number;readonly accelerationMps2:number;
  readonly rpm:number;readonly boostPa:number;readonly gear:number;readonly throttle:number;
  readonly frontSlip:number;readonly rearSlip:number;readonly frontTempC:number;readonly rearTempC:number;
}
export interface ShiftEvent{readonly etMs:number;readonly from:number;readonly to:number;readonly rpm:number}
export function sampleRace(etMs:number,distanceM:number,v:PhysicsState,p:PowertrainState):RaceSample{
  return Object.freeze({etMs,distanceM,speedMps:v.speedMps,accelerationMps2:v.accelerationMps2,rpm:p.engine.rpm,boostPa:p.engine.boostPa,
    gear:p.gearbox.gear,throttle:p.engine.throttle,frontSlip:v.front.slip,rearSlip:v.rear.slip,frontTempC:v.front.temperatureC,rearTempC:v.rear.temperatureC});
}
export function appendBounded<T>(items:readonly T[],item:T,limit:number):readonly T[]{
  return Object.freeze([...items.slice(Math.max(0,items.length-limit+1)),item]);
}

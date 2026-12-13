import type { RaceStart } from "../burnout/raceHandoff";
import type { PhysicsState } from "../physics/vehicle";
import type { PowertrainState, Pedals } from "../powertrain/assembly";

export const SAMPLE_EVERY_TICKS=6;
export const MAX_RACE_SAMPLES=1802;
export const MAX_SHIFT_EVENTS=512;
export const WHEELSPIN_THRESHOLD=.15;
export interface RaceSample {
  readonly tick:number; readonly etMs:number; readonly distanceM:number;
  readonly speedMps:number; readonly accelerationMps2:number; readonly rpm:number;
  readonly boostPa:number; readonly gear:number; readonly throttle:number; readonly brake:number;
  readonly clutch:number; readonly engineThrottle:number; readonly engineTempC:number;
  readonly frontTempC:number; readonly rearTempC:number; readonly frontWear:number; readonly rearWear:number;
  readonly frontSlip:number; readonly rearSlip:number;
}
export interface ShiftEvent {
  readonly etMs:number; readonly from:number; readonly to:number; readonly rpm:number;
}
export interface RaceTelemetry {
  readonly start:RaceStart; readonly frontFraction:number;
  readonly samples:readonly RaceSample[]; readonly last:RaceSample;
  readonly shifts:readonly ShiftEvent[]; readonly omittedShifts:number;
  readonly peakSpeedMps:number; readonly peakAccelerationMps2:number;
  readonly hundredMs:number|null; readonly twoHundredMs:number|null;
  readonly wheelspinMs:number; readonly closed:boolean;
}
function sample(start:RaceStart,tick:number,elapsedMs:number,v:PhysicsState,p:PowertrainState,input:Pedals):RaceSample {
  return Object.freeze({tick,etMs:Math.max(0,elapsedMs-start.departureElapsedMs),distanceM:v.distanceM-start.startBeamM,
    speedMps:v.speedMps,accelerationMps2:v.accelerationMps2,rpm:p.engine.rpm,boostPa:p.engine.boostPa,
    gear:p.gearbox.gear,throttle:input.throttle,brake:input.brake,clutch:input.clutch,engineThrottle:p.engine.throttle,
    engineTempC:p.engine.temperatureC,frontTempC:v.front.temperatureC,rearTempC:v.rear.temperatureC,
    frontWear:v.front.wear,rearWear:v.rear.wear,frontSlip:v.front.slip,rearSlip:v.rear.slip});
}
export function beginTelemetry(start:RaceStart,input:Pedals,frontFraction:number):RaceTelemetry {
  const first=sample(start,start.snapshotTick,start.snapshotElapsedMs,start.vehicle,start.powertrain,input);
  return Object.freeze({start,frontFraction,samples:Object.freeze([first]),last:first,shifts:Object.freeze([]),omittedShifts:0,
    peakSpeedMps:Math.max(0,first.speedMps),peakAccelerationMps2:first.accelerationMps2,
    hundredMs:null,twoHundredMs:null,wheelspinMs:0,closed:false});
}
function appendSample(samples:readonly RaceSample[],next:RaceSample):readonly RaceSample[] {
  if(samples.at(-1)?.tick===next.tick)return samples;
  // Retain launch and newest boundary even if a malformed caller exceeds the normal 180 s bound.
  return Object.freeze(samples.length<MAX_RACE_SAMPLES?[...samples,next]:[samples[0],...samples.slice(2),next]);
}
function speedTime(before:RaceSample,after:RaceSample,target:number,cutoff:number):number|null {
  if(before.speedMps>=target||after.speedMps<target||after.speedMps<=before.speedMps)return null;
  const time=before.etMs+(after.etMs-before.etMs)*(target-before.speedMps)/(after.speedMps-before.speedMps);
  return time<=cutoff+1e-9?time:null;
}
/** Collect from the existing physics tick, not browser FPS. Cutoff is authoritative R05 ET.
 * Raw final sample is the actual post-boundary snapshot; scalar metrics are clipped to ET. */
export function advanceTelemetry(t:RaceTelemetry,tick:number,elapsedMs:number,v:PhysicsState,p:PowertrainState,
    input:Pedals,cutoffEtMs:number,terminal:boolean):RaceTelemetry {
  if(t.closed||tick<=t.last.tick)return t;
  const next=sample(t.start,tick,elapsedMs,v,p,input),before=t.last;
  if(!Number.isFinite(cutoffEtMs)||cutoffEtMs<before.etMs-1e-6||cutoffEtMs>next.etMs+1e-6||next.etMs<=before.etMs)
    throw new RangeError("Invalid telemetry boundary");
  const cutoff=Math.max(before.etMs,Math.min(next.etMs,cutoffEtMs));
  const fraction=(cutoff-before.etMs)/(next.etMs-before.etMs);
  const speed=before.speedMps+(next.speedMps-before.speedMps)*fraction;
  const accel=before.accelerationMps2+(next.accelerationMps2-before.accelerationMps2)*fraction;
  const spinning=next.speedMps>=0&&((t.frontFraction>0&&next.frontSlip>WHEELSPIN_THRESHOLD)||(t.frontFraction<1&&next.rearSlip>WHEELSPIN_THRESHOLD));
  const shift=before.gear!==next.gear&&next.etMs<=cutoff+1e-9;
  const shifts=shift&&t.shifts.length<MAX_SHIFT_EVENTS?Object.freeze([...t.shifts,Object.freeze({etMs:next.etMs,from:before.gear,to:next.gear,rpm:next.rpm})]):t.shifts;
  return Object.freeze({...t,last:next,closed:terminal,
    samples:terminal||(tick-t.start.snapshotTick)%SAMPLE_EVERY_TICKS===0?appendSample(t.samples,next):t.samples,
    shifts,omittedShifts:t.omittedShifts+(shift&&shifts===t.shifts?1:0),
    peakSpeedMps:Math.max(t.peakSpeedMps,speed),peakAccelerationMps2:Math.max(t.peakAccelerationMps2,accel),
    hundredMs:t.hundredMs??(t.samples[0].speedMps<100/3.6?speedTime(before,next,100/3.6,cutoff):null),
    twoHundredMs:t.twoHundredMs??(t.samples[0].speedMps<200/3.6?speedTime(before,next,200/3.6,cutoff):null),
    wheelspinMs:t.wheelspinMs+(spinning?cutoff-before.etMs:0)});
}
export function closeTelemetry(t:RaceTelemetry):RaceTelemetry {
  return t.closed?t:Object.freeze({...t,closed:true,samples:appendSample(t.samples,t.last)});
}

import type {Motion} from "../physics/longitudinal";
export const TRAP_LENGTH_M=20.1168; // 66 ft average-speed zone
export interface TimingPoint{readonly elapsedMs:number;readonly speedMps:number}
export function forwardCrossing(before:Motion,after:Motion,beforeMs:number,afterMs:number,beamM:number):TimingPoint|null{
  if(![before.distanceM,after.distanceM,before.speedMps,after.speedMps,beforeMs,afterMs,beamM].every(Number.isFinite)||afterMs<=beforeMs)throw new RangeError("Invalid timing segment");
  if(!(before.distanceM<beamM&&after.distanceM>=beamM))return null;
  const f=(beamM-before.distanceM)/(after.distanceM-before.distanceM);
  return Object.freeze({elapsedMs:beforeMs+(afterMs-beforeMs)*f,speedMps:before.speedMps+(after.speedMps-before.speedMps)*f});
}
export function speedCrossing(before:Motion,after:Motion,beforeMs:number,afterMs:number,targetMps:number):number|null{
  if(before.speedMps>=targetMps||after.speedMps<targetMps||after.speedMps<=before.speedMps)return null;
  return beforeMs+(afterMs-beforeMs)*(targetMps-before.speedMps)/(after.speedMps-before.speedMps);
}
export function trapSpeed(entry:TimingPoint|undefined,exit:TimingPoint):number|null{
  return entry&&exit.elapsedMs>entry.elapsedMs?TRAP_LENGTH_M/((exit.elapsedMs-entry.elapsedMs)/1000):null;
}

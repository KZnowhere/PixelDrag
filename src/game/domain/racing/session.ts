import type {RaceHandoff,RaceStart,HandoffReason} from "../burnout/raceHandoff";
import type {PhysicsState} from "../physics/vehicle";
import type {PowertrainState} from "../powertrain/assembly";
import {applicableCheckpoints,type RaceTrack} from "./tracks";
import {forwardCrossing,speedCrossing,trapSpeed,TRAP_LENGTH_M,type TimingPoint} from "./timing";
import {appendBounded,sampleRace,MAX_SAMPLES,MAX_SHIFT_EVENTS,SAMPLE_EVERY_TICKS,type RaceSample,type ShiftEvent} from "./telemetry";

export const MAX_RACE_MS=180000;
export interface Split{readonly id:string;readonly label:string;readonly distanceM:number;readonly etMs:number;readonly speedMps:number;readonly trapMps:number|null}
export interface RaceMetrics{
  readonly maxSpeedMps:number;readonly maxAccelerationMps2:number;readonly wheelspinMs:number;
  readonly hundredMs:number|null;readonly twoHundredMs:number|null;
  readonly launchRpm:number;
}
export interface RaceRun{
  readonly start:RaceStart;readonly track:RaceTrack;readonly lastTick:number;readonly elapsedMs:number;
  readonly splits:readonly Split[];readonly trapEntries:Readonly<Record<string,TimingPoint>>;
  readonly metrics:RaceMetrics;readonly samples:readonly RaceSample[];readonly shifts:readonly ShiftEvent[];
}
export interface RaceResult{
  readonly etMs:number;readonly reactionMs:number;readonly totalMs:number;readonly finishSpeedMps:number;readonly trapMps:number|null;
}
export type RaceState=
  |Readonly<{phase:"idle"}>
  |Readonly<{phase:"awaitingLaunch";track:RaceTrack}>
  |Readonly<{phase:"invalid";track:RaceTrack;reason:HandoffReason;reactionMs:number|null}>
  |Readonly<{phase:"racing";run:RaceRun}>
  |Readonly<{phase:"finished";run:RaceRun;result:RaceResult}>
  |Readonly<{phase:"aborted";run:RaceRun;reason:HandoffReason|"raceTimeout"}>;
export const idleRace:RaceState=Object.freeze({phase:"idle"});
export function synchronizeRace(race:RaceState,handoff:RaceHandoff,track:RaceTrack):RaceState{
  if(race.phase==="finished"||race.phase==="invalid"||race.phase==="aborted")return race;
  if(handoff.phase==="awaitingLaunch"&&race.phase==="idle")return Object.freeze({phase:"awaitingLaunch",track});
  if(handoff.phase==="invalid")return Object.freeze({phase:"invalid",track,reason:handoff.reason,reactionMs:handoff.reactionMs});
  if(handoff.phase==="stopped"&&race.phase==="racing")return Object.freeze({phase:"aborted",run:race.run,reason:handoff.reason});
  if(handoff.phase!=="active"||race.phase!=="awaitingLaunch")return race;
  const start=handoff.start;
  const elapsedMs=start.snapshotElapsedMs-start.departureElapsedMs;
  const metrics:RaceMetrics=Object.freeze({maxSpeedMps:Math.max(0,start.vehicle.speedMps),maxAccelerationMps2:start.vehicle.accelerationMps2,
    wheelspinMs:0,hundredMs:null,twoHundredMs:null,launchRpm:start.powertrain.engine.rpm});
  const run:RaceRun=Object.freeze({start,track:race.track,lastTick:start.snapshotTick,elapsedMs,splits:Object.freeze([]),trapEntries:Object.freeze({}),
    metrics,samples:Object.freeze([sampleRace(elapsedMs,start.distanceAfterBeamM,start.vehicle,start.powertrain)]),shifts:Object.freeze([])});
  return Object.freeze({phase:"racing",run});
}
export function advanceRace(race:RaceState,before:PhysicsState,after:PhysicsState,oldPower:PowertrainState,power:PowertrainState,tick:number,elapsedMs:number):RaceState{
  if(race.phase!=="racing"||tick<=race.run.lastTick)return race;
  const previous=race.run,start=previous.start;
  const endMs=elapsedMs-start.departureElapsedMs;
  const beginMs=previous.elapsedMs;
  const finish=forwardCrossing(before,after,beginMs,endMs,start.startBeamM+previous.track.distanceM);
  const cutoff=Math.min(finish?.elapsedMs??endMs,MAX_RACE_MS);
  let splits=previous.splits,entries=previous.trapEntries;
  for(const checkpoint of applicableCheckpoints(previous.track)){
    if(splits.some(s=>s.id===checkpoint.id))continue;
    const beam=start.startBeamM+checkpoint.distanceM;
    if(checkpoint.trap&&!entries[checkpoint.id]){
      const entry=forwardCrossing(before,after,beginMs,endMs,beam-TRAP_LENGTH_M);
      if(entry&&entry.elapsedMs<=cutoff)entries=Object.freeze({...entries,[checkpoint.id]:entry});
    }
    const crossing=forwardCrossing(before,after,beginMs,endMs,beam);
    if(crossing&&crossing.elapsedMs<=cutoff)splits=Object.freeze([...splits,Object.freeze({id:checkpoint.id,label:checkpoint.label,distanceM:checkpoint.distanceM,
      etMs:crossing.elapsedMs,speedMps:crossing.speedMps,trapMps:checkpoint.trap?trapSpeed(entries[checkpoint.id],crossing):null})]);
  }
  const fraction=Math.min(1,Math.max(0,(cutoff-beginMs)/(endMs-beginMs)));
  const finalSpeed=before.speedMps+(after.speedMps-before.speedMps)*fraction;
  const threshold=(target:number)=>{const crossing=speedCrossing(before,after,beginMs,endMs,target);return crossing!==null&&crossing<=cutoff?crossing:null;};
  const metrics:RaceMetrics=Object.freeze({...previous.metrics,maxSpeedMps:Math.max(previous.metrics.maxSpeedMps,finalSpeed),
    maxAccelerationMps2:Math.max(previous.metrics.maxAccelerationMps2,before.accelerationMps2+(after.accelerationMps2-before.accelerationMps2)*fraction),
    wheelspinMs:previous.metrics.wheelspinMs+(Math.max(Math.abs(after.front.slip),Math.abs(after.rear.slip))>.15?Math.max(0,cutoff-beginMs):0),
    hundredMs:previous.metrics.hundredMs??threshold(100/3.6),twoHundredMs:previous.metrics.twoHundredMs??threshold(200/3.6)});
  const finished=finish!==null&&finish.elapsedMs<=MAX_RACE_MS;
  const terminal=finished||endMs>=MAX_RACE_MS;
  const samples=terminal||((tick-start.snapshotTick)%SAMPLE_EVERY_TICKS===0)?appendBounded(previous.samples,
    sampleRace(endMs,after.distanceM-start.startBeamM,after,power),MAX_SAMPLES):previous.samples;
  const shifts=oldPower.gearbox.gear!==power.gearbox.gear&&endMs<=cutoff?appendBounded(previous.shifts,Object.freeze({etMs:endMs,from:oldPower.gearbox.gear,to:power.gearbox.gear,rpm:power.engine.rpm}),MAX_SHIFT_EVENTS):previous.shifts;
  const run:RaceRun=Object.freeze({...previous,lastTick:tick,elapsedMs:cutoff,splits,trapEntries:entries,metrics,samples,shifts});
  if(finished){
    const last=splits.find(s=>s.distanceM===previous.track.distanceM);
    return Object.freeze({phase:"finished",run,result:Object.freeze({etMs:finish.elapsedMs,reactionMs:start.reactionMs,
      totalMs:finish.elapsedMs+start.reactionMs,finishSpeedMps:finish.speedMps,trapMps:last?.trapMps??null})});
  }
  if(terminal)return Object.freeze({phase:"aborted",run,reason:"raceTimeout"});
  return Object.freeze({phase:"racing",run});
}

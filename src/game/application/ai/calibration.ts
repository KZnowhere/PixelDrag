import {createAiParticipant} from "./participant";
import {createAiLaunchSession} from "./launchSession";
import {difficultyPlan,difficulties,type DifficultyLevel} from "../../domain/ai/difficulty";
import {createShiftStrategy} from "../../domain/ai/shifting";
import {vehicleRegistry} from "../../domain/vehicles/catalog";
import {idleRace,synchronizeRace,advanceRaceDistance,type RaceState} from "../../domain/racing/session";
import type {TrackId} from "../../domain/racing/tracks";
import type {RaceDistanceId} from "../../domain/racing/distances";
import {STEP_MS} from "../clock";

export interface CalibrationCase {
  readonly vehicleId:string; readonly trackId:TrackId; readonly distanceId:RaceDistanceId;
}
export interface CalibrationSample {
  readonly level:DifficultyLevel; readonly seed:number; readonly phase:RaceState["phase"];
  readonly rtMs:number|null; readonly etMs:number|null; readonly totalMs:number|null; readonly trapMps:number|null;
}
/** Controlled same-car trial isolates driver skill from opponent vehicle generation.
 * No match outcome or state manipulation. Uses the exact production policies and P05 timing. */
export function runCalibrationTrial(c:CalibrationCase,level:DifficultyLevel,seed:number):CalibrationSample {
  const configuration=vehicleRegistry.stockConfiguration(c.vehicleId);
  const car=vehicleRegistry.resolveConfiguration(configuration);
  const plan=difficultyPlan(level,seed,car.engine.redlineRpm);
  const launch=createAiLaunchSession(configuration,c.trackId,c.distanceId,seed,"pro",{...plan.launch,burnout:"skip"});
  let s=launch.initial;
  for(let i=0;i<2700&&s.phase!=="launched"&&s.phase!=="invalid";i++)s=launch.step(s);
  if(s.handoff.phase!=="active")return Object.freeze({level,seed,phase:"invalid",rtMs:s.tree.reactionMs,etMs:null,totalMs:null,trapMps:null});
  let race=synchronizeRace(synchronizeRace(idleRace,{phase:"awaitingLaunch"},c.distanceId,c.trackId),s.handoff);
  const ai=createAiParticipant(configuration,c.trackId,c.distanceId,seed),shift=createShiftStrategy(configuration,plan.shift);
  let state=s.participant;
  for(let i=0;i<10801&&race.phase==="racing";i++){
    const before=state;state=ai.step(state,shift.policy,{phase:"racing",treePhase:"launched"});
    race=advanceRaceDistance(race,before.vehicle,state.vehicle,before.driver.tick*STEP_MS,state.driver.tick*STEP_MS,state.driver.tick);
  }
  return Object.freeze({level,seed,phase:race.phase,rtMs:s.handoff.start.reactionMs,
    etMs:race.phase==="finished"?race.finish.etMs:null,totalMs:race.phase==="finished"?race.finish.totalMs:null,
    trapMps:race.phase==="finished"?race.finish.trapSpeedMps:null});
}
const median=(values:readonly number[]):number|null=>{
  if(!values.length)return null;
  const sorted=[...values].sort((a,b)=>a-b),middle=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
};
export function summarizeCalibration(samples:readonly CalibrationSample[]){
  return Object.freeze(difficulties.map(p=>{
    const group=samples.filter(s=>s.level===p.level),finished=group.filter(s=>s.phase==="finished");
    const values=(key:"rtMs"|"etMs"|"totalMs"|"trapMps")=>finished.flatMap(s=>s[key]===null?[]:[s[key]!]);
    const totals=values("totalMs");
    return Object.freeze({level:p.level,attempts:group.length,finished:finished.length,medianRtMs:median(values("rtMs")),
      medianEtMs:median(values("etMs")),medianTotalMs:median(totals),medianTrapMps:median(values("trapMps")),
      spreadMs:totals.length?Math.max(...totals)-Math.min(...totals):null});
  }));
}

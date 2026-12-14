import { createDifficultyOpponent } from "./difficultyOpponent";
import type { AiLaunchState } from "./launchSession";
import type { DifficultyLevel } from "../../domain/ai/difficulty";
import type { ArchetypeId } from "../../domain/ai/archetypes";
import type { OpponentDefinition } from "../../domain/ai/opponents";
import { idleRace,synchronizeRace,advanceRaceDistance,type RaceState } from "../../domain/racing/session";
import { interruptRaceHandoff,type HandoffReason } from "../../domain/burnout/raceHandoff";
import type { TrackId } from "../../domain/racing/tracks";
import type { RaceDistanceId } from "../../domain/racing/distances";
import type { TreeMode } from "../../domain/burnout/tree";
import { beginTelemetry,advanceTelemetry,closeTelemetry,type RaceTelemetry } from "../../domain/racing/telemetry";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { isTerminalRace,matchOutcome,type MatchOutcome } from "../../domain/ai/matchResult";
import { STEP_MS } from "../clock";
import { playableCatalog } from "../../domain/vehicles/availability";
import { idlePostRace, synchronizePostRace, isPostRaceMotionActive, interruptPostRace, type PostRaceState } from "../../domain/racing/postRace";

export interface MatchSelection {
  readonly competitive?:boolean; readonly rival?:string; readonly cupId?:string; readonly round?:number; readonly fixedVehicle?:string; readonly difficulty:DifficultyLevel; readonly archetype?:ArchetypeId; readonly seed:number;
}
export interface AiMatch {
  readonly selection:MatchSelection; readonly definition:OpponentDefinition;
  readonly build?:Readonly<{installed:readonly string[];tune:Readonly<Record<string,number>>;spent:number}>;
  readonly phase:"preparing"|"running"|"complete"|"cancelled";
  readonly launch:AiLaunchState; readonly ready:boolean; readonly race:RaceState;
  readonly telemetry:RaceTelemetry|null; readonly outcome:MatchOutcome|null; readonly reason:HandoffReason|null;
  /** Official match completion and this lane’s physical completion are independent. */
  readonly postRace:PostRaceState;
  readonly treeStartTick:number|null; readonly lastHostTick:number;
}
export function createMatchHost(selection:MatchSelection,trackId:TrackId,distanceId:RaceDistanceId,availability=playableCatalog){
  const ai=createDifficultyOpponent({raceId:"local-"+selection.seed,slot:0,seed:selection.seed},selection.difficulty,trackId,distanceId,"pro",selection.archetype,selection.fixedVehicle,availability,!!selection.rival);
  const car=vehicleRegistry.resolveConfiguration(ai.definition.configuration);
  const initial:AiMatch=Object.freeze({selection:Object.freeze({...selection}),definition:ai.definition,phase:"preparing",
    ...(ai.build?{build:Object.freeze({installed:ai.build.installed,tune:ai.build.tune,spent:ai.build.spent})}:{}),
    launch:ai.launch.initial,ready:false,race:idleRace,postRace:idlePostRace,telemetry:null,outcome:null,reason:null,treeStartTick:null,lastHostTick:0});
  const prepare=(m:AiMatch,tick:number):AiMatch=>{
    if(m.phase!=="preparing"||tick<=m.lastHostTick)return m;
    const launch=ai.launch.step(m.launch,tick);
    return Object.freeze({...m,launch,ready:ai.launch.ready(launch),lastHostTick:tick});
  };
  const begin=(m:AiMatch,mode:TreeMode,tick:number):AiMatch=>{
    if(m.phase!=="preparing"||!m.ready||!ai.launch.ready(m.launch))throw new Error("Opponent not ready");
    const launch=ai.launch.begin(m.launch,mode);
    return Object.freeze({...m,phase:"running",ready:false,launch,treeStartTick:tick,lastHostTick:tick,
      race:synchronizeRace(idleRace,launch.handoff,distanceId,trackId)});
  };
  const step=(m:AiMatch,player:RaceState,tick:number):AiMatch=>{
    if((m.phase!=="running" && !(m.phase==="complete" && isPostRaceMotionActive(m.postRace)))||tick<=m.lastHostTick)return m;
    if(tick!==m.lastHostTick+1)throw new Error("Match tick discontinuity");
    let {launch,race,telemetry,postRace}=m;
    if(race.phase==="finished" && isPostRaceMotionActive(postRace)){
      const participant=ai.participant.stepRunoff(launch.participant,tick-1-race.finish.snapshotTick);
      launch=Object.freeze({...launch,participant});
    }else if(!isTerminalRace(race)){
      if(race.phase==="awaitingLaunch"){
        launch=ai.launch.step(launch,tick);
        race=synchronizeRace(race,launch.handoff,distanceId,trackId);
        if(race.phase==="racing"&&launch.participant.lastInput)telemetry=beginTelemetry(race.start,launch.participant.lastInput,car.drive.frontFraction);
      }else if(race.phase==="racing"){
        const before=launch.participant;
        const participant=ai.participant.step(before,ai.shift.policy,{phase:"racing",treePhase:"launched"});
        launch=Object.freeze({...launch,participant});
        race=advanceRaceDistance(race,before.vehicle,participant.vehicle,(tick-1)*STEP_MS,tick*STEP_MS,tick);
        if(telemetry&&participant.lastInput&&"timing" in race)
          telemetry=advanceTelemetry(telemetry,tick,tick*STEP_MS,participant.vehicle,participant.powertrain,participant.lastInput,race.timing.elapsedMs,isTerminalRace(race));
        if(isTerminalRace(race))launch=Object.freeze({...launch,handoff:interruptRaceHandoff(launch.handoff,race.phase==="finished"?"raceFinished":"raceTimeout")});
      }
    }
    const outcome=m.phase==="complete"?m.outcome:matchOutcome(player,race);
    if(race.phase==="finished")
      postRace=synchronizePostRace(postRace,race.finish.snapshotTick,tick,outcome===null,
        ai.participant.observeRunoff(launch.participant,race.finish,postRace.phase==="idle"));
    return Object.freeze({...m,launch,race,telemetry,postRace,lastHostTick:tick,outcome,phase:outcome===null?"running":"complete"});
  };
  return Object.freeze({initial,prepare,begin,step});
}
export function cancelMatch(m:AiMatch,reason:HandoffReason):AiMatch{
  // A pause after a result is known only interrupts runoff, not the outcome.
  if(m.phase==="complete"){
    const postRace=interruptPostRace(m.postRace);
    return postRace===m.postRace?m:Object.freeze({...m,postRace});
  }
  if(m.phase!=="running"&&m.phase!=="preparing")return m;
  const handoff=interruptRaceHandoff(m.launch.handoff,reason);
  const interrupted=interruptPostRace(m.postRace);
  const postRace=interrupted.phase==="idle"||interrupted.resultsReady?interrupted:
    Object.freeze({...interrupted,resultsReady:true});
  return Object.freeze({...m,phase:"cancelled",ready:false,outcome:"noContest",reason,
    postRace,
    launch:Object.freeze({...m.launch,handoff}),race:synchronizeRace(m.race,handoff),
    telemetry:m.telemetry?closeTelemetry(m.telemetry):null});
}

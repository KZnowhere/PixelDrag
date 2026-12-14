import { createAiParticipant,type AiParticipantState,type AiPreparationContext } from "./participant";
import { launchPlan,firstGear,holdPedals,launchPedals,stagingPedals,type LaunchSettings } from "../../domain/ai/launch";
import { idleBurnout,transitionBurnout,type BurnoutState } from "../../domain/burnout/session";
import { idleStaging,beginStaging,stepStaging,configureLaunch,armStaging,canReady,stagingPosition,cancelStaging,type StagingState } from "../../domain/burnout/staging";
import { idleTree,startTree,stepTree,treeSchedules,type TreeMode,type TreeState } from "../../domain/burnout/tree";
import { idleRaceHandoff,beginRaceHandoff,resolveRaceHandoff,type RaceHandoff } from "../../domain/burnout/raceHandoff";
import { tirePreparation } from "../../domain/burnout/tirePreparation";
import { stockPhysics,type PhysicsSetup } from "../../domain/physics/vehicle";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import type { VehicleConfiguration } from "../../domain/vehicles/definitions";
import { resolveTrack,type TrackId } from "../../domain/racing/tracks";
import type { RaceDistanceId } from "../../domain/racing/distances";

export type AiLaunchPhase="burnout"|"staging"|"ready"|"awaitingLaunch"|"launched"|"invalid";
export interface AiLaunchState {
  readonly phase:AiLaunchPhase;
  readonly participant:AiParticipantState;
  readonly burnout:BurnoutState;
  readonly staging:StagingState;
  readonly tree:TreeState;
  readonly handoff:RaceHandoff;
  readonly readyTicks:number;
  readonly recoveryTicks:number;
  readonly reason:string|null;
}
/** Standalone preparation session. Exactly one shared physics step per host tick.
 * The local tree is for testing/preview; AI07 must coordinate a common race tree. */
export function createAiLaunchSession(configuration:VehicleConfiguration,trackId:TrackId,distanceId:RaceDistanceId,seed:number,mode:TreeMode,settings:LaunchSettings={},prepared?:PhysicsSetup){
  const resolved=vehicleRegistry.resolveConfiguration(configuration),road=resolveTrack(trackId).road;
  const setup=prepared??stockPhysics(resolved),car=setup.powertrain;
  const plan=launchPlan(car.engine,seed,settings),participant=createAiParticipant(configuration,trackId,distanceId,seed,setup);
  // Validate mode eagerly, even before preparation.
  startTree(mode);
  const cold=participant.initial.vehicle;
  const needsHeat=(car.drive.frontFraction>0&&tirePreparation(setup.frontTire,cold.front).status==="cold")||
    (car.drive.frontFraction<1&&tirePreparation(setup.rearTire,cold.rear).status==="cold");
  const perform=plan.burnout==="perform"||(plan.burnout==="auto"&&car.drive.layout!=="AWD"&&needsHeat);
  const burnout=transitionBurnout(transitionBurnout(idleBurnout,"prepare"),perform?"begin":"skip");
  const initial:AiLaunchState=Object.freeze({phase:perform?"burnout":"staging",participant:participant.initial,burnout,
    staging:perform?idleStaging:beginStaging(burnout,idleStaging,cold.distanceM,car.engine),tree:idleTree,handoff:idleRaceHandoff,
    readyTicks:0,recoveryTicks:0,reason:null});
  const step=(s:AiLaunchState,hostTick?:number):AiLaunchState=>{
    if(s.phase==="launched"||s.phase==="invalid")return s;
    let context:AiPreparationContext={phase:s.phase==="ready"?"staging":s.phase,treePhase:s.tree.phase,staging:s.staging};
    let recoveryTicks=s.recoveryTicks;
    const v=s.participant.vehicle;
    const offset=stagingPosition(s.staging,v.distanceM);
    if(s.phase==="burnout"){
      context={phase:"burnout",treePhase:"idle"};
      const hot=(car.drive.frontFraction>0&&tirePreparation(setup.frontTire,v.front).status!=="cold")||
        (car.drive.frontFraction<1&&tirePreparation(setup.rearTire,v.rear).status!=="cold");
      const worn=Math.max(v.front.wear,v.rear.wear)>.01;
      if(recoveryTicks>0||s.burnout.elapsedTicks>=180||hot||worn)recoveryTicks++;
    }
    const next=participant.step(s.participant,o=>{
      if(s.phase==="burnout"){
        if(recoveryTicks>0)return holdPedals;
        if(s.burnout.elapsedTicks<61||o.gear!==1||o.shiftRemainingS>0)return firstGear(o);
        return {throttle:1,brake:1,clutch:0,shifts:[]};
      }
      if(s.phase==="staging")return stagingPedals(o,offset);
      if(s.phase==="ready")return {...holdPedals,throttle:1};
      const releaseTick=treeSchedules[s.tree.mode].greenTick+plan.reactionDelayTicks;
      return launchPedals(o,s.tree.elapsedTicks-releaseTick,plan);
    },context);
    if(s.phase==="burnout"){
      let b=transitionBurnout(s.burnout,"tick");
      if(recoveryTicks>=120)b=transitionBurnout(b,"finish");
      if(b.phase==="completed")return Object.freeze({...s,participant:next,burnout:b,recoveryTicks,
        phase:"staging",staging:beginStaging(b,idleStaging,next.vehicle.distanceM,car.engine)});
      return Object.freeze({...s,participant:next,burnout:b,recoveryTicks});
    }
    if(s.phase==="awaitingLaunch"){
      const tree=stepTree(s.tree,offset,stagingPosition(s.staging,next.vehicle.distanceM),next.powertrain.gearbox.gear===1&&next.powertrain.gearbox.shiftRemainingS===0);
      const handoff=resolveRaceHandoff(s.handoff,tree,{configuration,road,burnout:s.burnout,staging:s.staging,
        tick:hostTick??next.driver.tick,vehicle:next.vehicle,powertrain:next.powertrain});
      if(handoff.phase==="active")return Object.freeze({...s,participant:next,tree,handoff,phase:"launched",staging:Object.freeze({...s.staging,phase:"handedOff",launchTicks:0})});
      if(handoff.phase==="invalid")return Object.freeze({...s,participant:next,tree,handoff,phase:"invalid",reason:handoff.reason,staging:cancelStaging(s.staging,"cancelled")});
      return Object.freeze({...s,participant:next,tree,handoff});
    }
    let staging=stepStaging(s.staging,next.vehicle,next.powertrain);
    if(staging.phase==="cancelled")return Object.freeze({...s,participant:next,staging,phase:"invalid",reason:staging.reason});
    if(s.phase==="staging"&&canReady(staging,next.vehicle,next.powertrain)){
      staging=armStaging(configureLaunch(staging,car.engine,true,plan.targetRpm),next.vehicle,next.powertrain);
      return Object.freeze({...s,participant:next,staging,phase:"ready",readyTicks:0});
    }
    if(s.phase==="ready"){
      const readyTicks=s.readyTicks+1;
      if(hostTick===undefined&&readyTicks>=90&&canReady(staging,next.vehicle,next.powertrain))
        return Object.freeze({...s,participant:next,staging,readyTicks,phase:"awaitingLaunch",tree:startTree(mode),handoff:beginRaceHandoff(s.handoff)});
      return Object.freeze({...s,participant:next,staging,readyTicks});
    }
    return Object.freeze({...s,participant:next,staging});
  };
  const ready=(s:AiLaunchState)=>s.phase==="ready"&&s.readyTicks>=90&&canReady(s.staging,s.participant.vehicle,s.participant.powertrain);
  const begin=(s:AiLaunchState,treeMode:TreeMode):AiLaunchState=>{
    if(!ready(s))throw new Error("AI not staged");
    return Object.freeze({...s,phase:"awaitingLaunch",tree:startTree(treeMode),handoff:beginRaceHandoff(s.handoff)});
  };
  return Object.freeze({initial,plan,step,ready,begin});
}

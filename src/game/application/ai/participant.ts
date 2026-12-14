import { burnoutDriverInput } from "../../domain/burnout/drivePolicy";
import { stagingDriverInput,type StagingState } from "../../domain/burnout/staging";
import type { TreePhase } from "../../domain/burnout/tree";
import type { DriverPhase } from "../../domain/ai/driver";
import { STEP_MS } from "../clock";
import { createDriverState,decideDriver,type DriverObservation,type DriverPolicy,type DriverState } from "../../domain/ai/driver";
import { parkedVehicle,stockPhysics,stepVehicle,type PhysicsState,type PhysicsSetup } from "../../domain/physics/vehicle";
import { parkedPowertrain,type PowertrainState,type Pedals } from "../../domain/powertrain/assembly";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import type { VehicleConfiguration } from "../../domain/vehicles/definitions";
import { resolveTrack,type TrackId } from "../../domain/racing/tracks";
import { resolveRaceDistance,type RaceDistanceId } from "../../domain/racing/distances";
import { runoffBrakeCapability,runoffPedals,runoffAtRest,planRunoffLength } from "../../domain/racing/runoff";
import type { TimedRaceFinish } from "../../domain/racing/timing";

/** Trusted preparation context, supplied by the session host, never by a DriverPolicy. */
export interface AiPreparationContext {
  readonly phase:DriverPhase;
  readonly treePhase:TreePhase;
  readonly staging?:StagingState;
}
export interface AiParticipantState {
  readonly driver:DriverState;
  readonly vehicle:PhysicsState;
  readonly powertrain:PowertrainState;
  readonly lastInput:Pedals|null;
}
/** AI01 standalone fixed-tick adapter. The future race host supplies the schedule;
 * this module creates no RAF, interval, clock or race outcome. Free-drive is the default; AI03 supplies trusted preparation context. AI07 will host shared race scheduling. */
export function createAiParticipant(configuration:VehicleConfiguration,trackId:TrackId,distanceId:RaceDistanceId,seed:number,prepared?:PhysicsSetup) {
  const resolved=vehicleRegistry.resolveConfiguration(configuration);
  const setup=prepared??stockPhysics(resolved),car=setup.powertrain;
  if(car.chassis.id!==resolved.chassis.id)throw new Error("Opponent setup chassis mismatch");
  const road=resolveTrack(trackId).road;
  resolveRaceDistance(distanceId);
  const initial:AiParticipantState=Object.freeze({driver:createDriverState(seed),
    vehicle:parkedVehicle(road.ambientC),powertrain:parkedPowertrain(car,road.ambientC),lastInput:null});
  const observe=(s:AiParticipantState,context?:AiPreparationContext):DriverObservation=>Object.freeze({
    tick:s.driver.tick,phase:context?.phase??"freeDrive",treePhase:context?.treePhase??"idle",trackId,distanceId,
    distanceM:s.vehicle.distanceM,speedMps:s.vehicle.speedMps,accelerationMps2:s.vehicle.accelerationMps2,
    rpm:s.powertrain.engine.rpm,idleRpm:car.engine.idleRpm,redlineRpm:car.engine.redlineRpm,limiterRpm:car.engine.limiterRpm,
    gear:s.powertrain.gearbox.gear,forwardGears:car.transmission.forwardRatios.length,shiftRemainingS:s.powertrain.gearbox.shiftRemainingS,
    boostPa:s.powertrain.engine.boostPa,engineTempC:s.powertrain.engine.temperatureC,frontDriveFraction:car.drive.frontFraction,
    drivenWheelOmega:s.vehicle.front.omega*car.drive.frontFraction+s.vehicle.rear.omega*(1-car.drive.frontFraction),
    frontSlip:s.vehicle.front.slip,rearSlip:s.vehicle.rear.slip,frontTempC:s.vehicle.front.temperatureC,rearTempC:s.vehicle.rear.temperatureC,
    frontWear:s.vehicle.front.wear,rearWear:s.vehicle.rear.wear,
  });
  const step=(s:AiParticipantState,policy:DriverPolicy,context?:AiPreparationContext):AiParticipantState=>{
    const decision=decideDriver(s.driver,observe(s,context),policy);
    // Same fixed dt, manual command mode, road and actual physics as P05 player runtime.
    const pedals={...decision.input,automatic:false};
    const input=context?.phase==="burnout"?burnoutDriverInput(car.drive,pedals)
      :context?.staging?stagingDriverInput(context.treePhase==="green"?{...context.staging,limiterEnabled:false}:context.staging,car.engine,pedals):pedals;
    const next=stepVehicle(setup,s.vehicle,s.powertrain,input,road,STEP_MS/1000);
    return Object.freeze({...next,driver:decision.state,lastInput:decision.input});
  };
  // The driver policy and RNG stop at the finish beam. Only the same physical
  // shutdown controller used by the player may move this lane afterwards.
  const stepRunoff=(s:AiParticipantState,ageTicks:number):AiParticipantState=>{
    const input=runoffPedals(ageTicks,s.vehicle.speedMps,runoffBrakeCapability(setup));
    const next=stepVehicle(setup,s.vehicle,s.powertrain,input,road,STEP_MS/1000);
    return Object.freeze({...next,driver:s.driver,lastInput:Object.freeze(input)});
  };
  const observeRunoff=(s:AiParticipantState,finish:TimedRaceFinish,initial:boolean)=>({
    atRest:runoffAtRest(s.vehicle.speedMps,s.vehicle.front.omega,s.vehicle.rear.omega),
    travelM:s.vehicle.distanceM-finish.finishBeamM,
    remainingM:planRunoffLength(initial?finish.finishSpeedMps:s.vehicle.speedMps,runoffBrakeCapability(setup),road.grip),
  });
  return Object.freeze({initial,observe,step,stepRunoff,observeRunoff});
}

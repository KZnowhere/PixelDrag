import { STEP_MS } from "../clock";
import { createDriverState,decideDriver,type DriverObservation,type DriverPolicy,type DriverState } from "../../domain/ai/driver";
import { parkedVehicle,stockPhysics,stepVehicle,type PhysicsState } from "../../domain/physics/vehicle";
import { parkedPowertrain,type PowertrainState,type Pedals } from "../../domain/powertrain/assembly";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import type { VehicleConfiguration } from "../../domain/vehicles/definitions";
import { resolveTrack,type TrackId } from "../../domain/racing/tracks";
import { resolveRaceDistance,type RaceDistanceId } from "../../domain/racing/distances";

export interface AiParticipantState {
  readonly driver:DriverState;
  readonly vehicle:PhysicsState;
  readonly powertrain:PowertrainState;
  readonly lastInput:Pedals|null;
}
/** AI01 standalone fixed-tick adapter. The future race host supplies the schedule;
 * this module creates no RAF, interval, clock or race outcome. Only free-drive
 * physics is wired here. AI03/AI07 will route shared burnout/staging/race rules. */
export function createAiParticipant(configuration:VehicleConfiguration,trackId:TrackId,distanceId:RaceDistanceId,seed:number) {
  const car=vehicleRegistry.resolveConfiguration(configuration);
  const road=resolveTrack(trackId).road;
  resolveRaceDistance(distanceId);
  const setup=stockPhysics(car);
  const initial:AiParticipantState=Object.freeze({driver:createDriverState(seed),
    vehicle:parkedVehicle(road.ambientC),powertrain:parkedPowertrain(car,road.ambientC),lastInput:null});
  const observe=(s:AiParticipantState):DriverObservation=>Object.freeze({
    tick:s.driver.tick,phase:"freeDrive",treePhase:"idle",trackId,distanceId,
    distanceM:s.vehicle.distanceM,speedMps:s.vehicle.speedMps,accelerationMps2:s.vehicle.accelerationMps2,
    rpm:s.powertrain.engine.rpm,idleRpm:car.engine.idleRpm,redlineRpm:car.engine.redlineRpm,limiterRpm:car.engine.limiterRpm,
    gear:s.powertrain.gearbox.gear,forwardGears:car.transmission.forwardRatios.length,shiftRemainingS:s.powertrain.gearbox.shiftRemainingS,
    boostPa:s.powertrain.engine.boostPa,engineTempC:s.powertrain.engine.temperatureC,frontDriveFraction:car.drive.frontFraction,
    frontSlip:s.vehicle.front.slip,rearSlip:s.vehicle.rear.slip,frontTempC:s.vehicle.front.temperatureC,rearTempC:s.vehicle.rear.temperatureC,
    frontWear:s.vehicle.front.wear,rearWear:s.vehicle.rear.wear,
  });
  const step=(s:AiParticipantState,policy:DriverPolicy):AiParticipantState=>{
    const decision=decideDriver(s.driver,observe(s),policy);
    // Same fixed dt, manual command mode, road and actual physics as P05 player runtime.
    const next=stepVehicle(setup,s.vehicle,s.powertrain,{...decision.input,automatic:false},road,STEP_MS/1000);
    return Object.freeze({...next,driver:decision.state,lastInput:decision.input});
  };
  return Object.freeze({initial,observe,step});
}

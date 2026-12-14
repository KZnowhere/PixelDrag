import {active} from "../../domain/workshop";
import { requireVehicleId, type GameState } from "../../application/runtime";
import type { HeldActions } from "../../application/input/controller";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { raceDistanceProgress, resolveRaceDistance } from "../../domain/racing/distances";
import { resolveTrack } from "../../domain/racing/tracks";
import { treeLights } from "../../domain/burnout/tree";
import { canReady, stagingPosition, PRE_STAGE_M, STAGE_M, STAGE_END_M } from "../../domain/burnout/staging";

export const SHIFT_WARNING_FRACTION = .95;
import { WHEELSPIN_THRESHOLD } from "../../domain/racing/telemetry";

/** Read-only presentation projection. No clock, input mutation or new physics. */
export function racingHud(state: GameState, held: HeldActions) {
  const {race,vehicle,powertrain,staging,tree}=state;
  const car=vehicleRegistry.resolveConfiguration(active(state.player?.progression,state.selectedVehicleId)?.configuration??vehicleRegistry.stockConfiguration(requireVehicleId(state.selectedVehicleId)));
  const distanceId="distanceId" in race?race.distanceId:state.raceDistanceId;
  const track=resolveTrack("trackId" in race?race.trackId:state.trackId);
  const distanceM=resolveRaceDistance(distanceId);
  const start="start" in race?race.start:null;
  const timing="timing" in race?race.timing:null;
  const progressM=start?raceDistanceProgress(distanceId,start,vehicle):0;
  const gear=powertrain.gearbox.gear;
  const rpm=powertrain.engine.rpm;
  const shifting=powertrain.gearbox.shiftRemainingS>0;
  const shiftWarning=state.status==="running" && gear>0 && gear<car.transmission.forwardRatios.length && !shifting &&
    rpm>=car.engine.redlineRpm*SHIFT_WARNING_FRACTION;
  // Positive longitudinal slip at a driven axle estimates forward wheelspin; braking slip is not wheelspin.
  const wheelspin=vehicle.speedMps>=0 && ((car.drive.frontFraction>0 && vehicle.front.slip>WHEELSPIN_THRESHOLD) ||
    (car.drive.frontFraction<1 && vehicle.rear.slip>WHEELSPIN_THRESHOLD));
  const lights=treeLights(tree);
  const offset=stagingPosition(staging,vehicle.distanceM);
  const positioning=["approach","pre-stage","staged","ready"].includes(staging.phase);
  const preStage=positioning&&offset>=PRE_STAGE_M&&offset<=STAGE_END_M;
  const staged=positioning&&offset>=STAGE_M&&offset<=STAGE_END_M;
  return {
    trackName:track.name,distanceM,progressM,remainingM:distanceM-progressM,
    phase:race.phase, speedKmh:vehicle.speedMps*3.6,rpm,redlineRpm:car.engine.redlineRpm,limiterRpm:car.engine.limiterRpm,
    gear:gear===0?"N":gear===-1?"R":String(gear),shiftWarning,shifting,missedShift:powertrain.gearbox.missed,
    boostKpa:powertrain.engine.boostPa/1000,actualThrottle:powertrain.engine.throttle,
    pedals:{throttle:Number(held.throttle),brake:Number(held.brake),clutch:Number(held.clutch)},
    front:vehicle.front,rear:vehicle.rear,wheelspin,
    rtMs:timing?.reactionMs??(race.phase==="invalid"?race.reactionMs:null),etMs:timing?.elapsedMs??null,
    latestSplit:timing?.splits.at(-1)??null,
    twoStep:staging.phase==="ready"&&staging.limiterEnabled&&tree.phase!=="green",
    preStage,staged,lights,treePhase:tree.phase,
    canStartTree:state.status==="running"&&tree.phase==="idle"&&staging.phase==="ready"&&canReady(staging,vehicle,powertrain)&&offset<STAGE_END_M,
  };
}

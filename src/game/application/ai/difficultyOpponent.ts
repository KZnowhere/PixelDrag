import { createOpponent } from "./opponent";
import { createAiLaunchSession } from "./launchSession";
import { difficultyConstraints,difficultyPlan,type DifficultyLevel } from "../../domain/ai/difficulty";
import { createShiftStrategy } from "../../domain/ai/shifting";
import type { OpponentRequest } from "../../domain/ai/opponents";
import type { TrackId } from "../../domain/racing/tracks";
import type { RaceDistanceId } from "../../domain/racing/distances";
import type { TreeMode } from "../../domain/burnout/tree";
import { vehicleRegistry } from "../../domain/vehicles/catalog";

/** Standalone composed policies; AI07 owns common race scheduling and result evaluation. */
export function createDifficultyOpponent(request:OpponentRequest,level:DifficultyLevel,trackId:TrackId,distanceId:RaceDistanceId,mode:TreeMode){
  const opponent=createOpponent({...request,constraints:difficultyConstraints(level,request.constraints)},trackId,distanceId);
  const {configuration,driverSeed}=opponent.definition;
  const car=vehicleRegistry.resolveConfiguration(configuration);
  const plan=difficultyPlan(level,driverSeed,car.engine.redlineRpm);
  return Object.freeze({...opponent,plan,launch:createAiLaunchSession(configuration,trackId,distanceId,driverSeed,mode,plan.launch),
    shift:createShiftStrategy(configuration,plan.shift)});
}

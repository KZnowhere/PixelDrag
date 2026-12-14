import { archetypePool,resolveArchetype,tuneArchetype,type ArchetypeId } from "../../domain/ai/archetypes";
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
export function createDifficultyOpponent(request:OpponentRequest,level:DifficultyLevel,trackId:TrackId,distanceId:RaceDistanceId,mode:TreeMode,archetypeId?:ArchetypeId,fixedVehicle?:string){
  // Invitational fields specify the chassis. Skill still controls the driver.
  if(fixedVehicle&&archetypeId)throw Error("Choose either a fixed car or an archetype");
  const rules=difficultyConstraints(level,request.constraints);
  const constraints=fixedVehicle?{...rules,vehicleIds:[fixedVehicle]}:rules;
  if(fixedVehicle)request={...request,configurations:[vehicleRegistry.stockConfiguration(fixedVehicle)]};
  const archetype=archetypeId===undefined?null:resolveArchetype(archetypeId);
  const configurations=archetype?archetypePool(archetype.id,constraints,request.configurations).map(v=>v.configuration):request.configurations;
  const opponent=createOpponent({...request,constraints,configurations},trackId,distanceId);
  const {configuration,driverSeed}=opponent.definition;
  const car=vehicleRegistry.resolveConfiguration(configuration);
  const base=difficultyPlan(level,driverSeed,car.engine.redlineRpm);
  const plan=archetype?tuneArchetype(base,archetype.id,configuration):base;
  return Object.freeze({...opponent,archetype,plan,launch:createAiLaunchSession(configuration,trackId,distanceId,driverSeed,mode,plan.launch),
    shift:createShiftStrategy(configuration,plan.shift)});
}

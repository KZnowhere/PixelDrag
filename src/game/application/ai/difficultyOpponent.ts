import { archetypePool,resolveArchetype,tuneArchetype,type ArchetypeId } from "../../domain/ai/archetypes";
import { createOpponent } from "./opponent";
import { createAiLaunchSession } from "./launchSession";
import { difficultyConstraints,difficultyPlan,type DifficultyLevel } from "../../domain/ai/difficulty";
import { createShiftStrategy } from "../../domain/ai/shifting";
import type { OpponentRequest } from "../../domain/ai/opponents";
import type { TrackId } from "../../domain/racing/tracks";
import type { RaceDistanceId } from "../../domain/racing/distances";
import type { TreeMode } from "../../domain/burnout/tree";
import { vehicleContent, vehicleRegistry } from "../../domain/vehicles/catalog";
import { playableCatalog } from "../../domain/vehicles/availability";
import { createOpponentBuild } from "../../domain/ai/build";
import { createAiParticipant } from "./participant";

/** Standalone composed policies; AI07 owns common race scheduling and result evaluation. */
export function createDifficultyOpponent(request:OpponentRequest,level:DifficultyLevel,trackId:TrackId,distanceId:RaceDistanceId,mode:TreeMode,archetypeId?:ArchetypeId,fixedVehicle?:string,availability=playableCatalog,upgradeFixed=false){
  // Invitational fields specify the chassis. Skill still controls the driver.
  if(fixedVehicle&&archetypeId)throw Error("Choose either a fixed car or an archetype");
  const rules=difficultyConstraints(level,request.constraints,availability);
  const constraints=fixedVehicle?{...rules,vehicleIds:[fixedVehicle]}:rules;
  const buildsFor=(id:string)=>[
    vehicleRegistry.stockConfiguration(id),
    ...(vehicleContent.getPackage(id)?.compatibleBuilds.map(b=>b.configuration)??[]),
  ];
  if(fixedVehicle){
    availability.require(fixedVehicle);
    if(request.constraints?.vehicleIds&&!request.constraints.vehicleIds.includes(fixedVehicle))throw Error("No eligible fixed opponent");
    // Career rivals may use compatible configurations within the conversion budget.
    // Fixed cup and class entries must retain factory mechanics and their saved rules.
    request={...request,configurations:upgradeFixed&&!availability.fixtures
      ?buildsFor(fixedVehicle):[vehicleRegistry.stockConfiguration(fixedVehicle)]};
  }else if(!availability.fixtures&&!request.configurations){
    request={...request,configurations:availability.listVehicles().flatMap(v=>buildsFor(v.id))};
  }
  const archetype=archetypeId===undefined?null:resolveArchetype(archetypeId);
  const configurations=archetype?archetypePool(archetype.id,constraints,request.configurations,availability).map(v=>v.configuration):request.configurations;
  const opponent=createOpponent({...request,constraints,configurations},trackId,distanceId,availability);
  const {configuration,driverSeed}=opponent.definition;
  const car=vehicleRegistry.resolveConfiguration(configuration);
  const base=difficultyPlan(level,driverSeed,car.engine.redlineRpm);
  const plan=archetype?tuneArchetype(base,archetype.id,configuration):base;
  const build=!availability.fixtures&&(!fixedVehicle||upgradeFixed)?createOpponentBuild(opponent.definition,level,true):null;
  const participant=build?createAiParticipant(configuration,trackId,distanceId,driverSeed,build.setup):opponent.participant;
  return Object.freeze({...opponent,participant,build,archetype,plan,launch:createAiLaunchSession(configuration,trackId,distanceId,driverSeed,mode,plan.launch,build?.setup),
    shift:createShiftStrategy(configuration,plan.shift)});
}

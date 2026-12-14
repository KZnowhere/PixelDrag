import { clamp } from "../powertrain/engine";
import { vehicleRegistry } from "../vehicles/catalog";
import { playableCatalog } from "../vehicles/availability";
import type { VehicleConfiguration } from "../vehicles/definitions";
import { eligibleOpponentVehicles,type OpponentConstraints,type OpponentVehicle } from "./opponents";
import type { difficultyPlan } from "./difficulty";

export type ArchetypeId="fwd-sleeper"|"awd-launch"|"rwd-muscle"|"diesel-truck"|"lightweight-drag"|"high-power-drag";
export interface OpponentArchetype {
  readonly id:ArchetypeId; readonly name:string;
  readonly constraints:OpponentConstraints;
  readonly launchBias:number; readonly clutchBiasTicks:number;
  readonly shiftBiasFraction:number; readonly slipThresholdBias:number; readonly slipThrottleBias:number;
}
function archetype(id:ArchetypeId,name:string,constraints:OpponentConstraints,launchBias:number,clutchBiasTicks:number,
    shiftBiasFraction:number,slipThresholdBias:number,slipThrottleBias:number):OpponentArchetype{
  return Object.freeze({id,name,constraints:Object.freeze(constraints),launchBias,clutchBiasTicks,shiftBiasFraction,slipThresholdBias,slipThrottleBias});
}
export const archetypes=Object.freeze([
  archetype("fwd-sleeper","FWD Sleeper",{drivetrains:Object.freeze(["FWD"] as const),fuels:Object.freeze(["petrol"] as const)},-.035,3,.01,-.08,-.05),
  archetype("awd-launch","AWD Launch Specialist",{drivetrains:Object.freeze(["AWD"] as const)},.055,-2,0,.06,.03),
  archetype("rwd-muscle","RWD Muscle Car",{drivetrains:Object.freeze(["RWD"] as const),categories:Object.freeze(["muscle","classic"] as const)},-.025,2,-.025,-.04,-.03),
  archetype("diesel-truck","Diesel Drag Truck",{fuels:Object.freeze(["diesel"] as const),categories:Object.freeze(["pickup","diesel-truck"] as const)},-.07,2,-.035,-.025,-.01),
  archetype("lightweight-drag","Lightweight Drag Build",{maxMassKg:1200,categories:Object.freeze(["hatchback","sports","drag","coupe"] as const)},-.02,1,.015,-.06,-.03),
  archetype("high-power-drag","High-power Drag Car",{categories:Object.freeze(["supercar","hypercar","drag"] as const)},.035,1,.005,-.04,-.02),
]);
export function resolveArchetype(id:ArchetypeId):OpponentArchetype{
  const result=archetypes.find(a=>a.id===id);
  if(!result)throw new RangeError("Invalid opponent archetype");
  return result;
}
/** Filter the already validated difficulty pool by actual mechanical attributes.
 * Invalid explicit builds still fail in the authoritative AI02 validator.
 * Additional power check for high-power archetype uses installed engine ID, not a stat bonus. */
export function archetypePool(id:ArchetypeId,constraints:OpponentConstraints,configurations?:readonly VehicleConfiguration[],availability=playableCatalog):readonly OpponentVehicle[]{
  const a=resolveArchetype(id);
  const eligible=eligibleOpponentVehicles(constraints,configurations,availability);
  const filtered=eligibleOpponentVehicles(a.constraints,eligible.map(v=>v.configuration),availability);
  return Object.freeze(filtered.filter(v=>id!=="high-power-drag"||vehicleRegistry.resolveConfiguration(v.configuration).engine.maxBoostPa>0));
}
export function tuneArchetype(plan:ReturnType<typeof difficultyPlan>,archetypeId:ArchetypeId,configuration:VehicleConfiguration){
  const a=resolveArchetype(archetypeId),car=vehicleRegistry.resolveConfiguration(configuration);
  const q=plan.profile.tuningQuality;
  // Driver calibration only. The future P09 tuning engine owns ECU, ratios, tires and suspension.
  const launch=Object.freeze({...plan.launch,
    rpmFraction:clamp(plan.launch.rpmFraction!+q*a.launchBias,.25,.9),
    clutchReleaseTicks:clamp(Math.round(plan.launch.clutchReleaseTicks!+q*a.clutchBiasTicks),1,60),
    slipThreshold:clamp(plan.launch.slipThreshold!+q*a.slipThresholdBias,0,1),
    slipThrottle:clamp(plan.launch.slipThrottle!+q*a.slipThrottleBias,0,1)});
  const shift=Object.freeze({...plan.shift,
    targetOffsetRpm:Math.round(clamp(plan.shift.targetOffsetRpm!+q*a.shiftBiasFraction*car.engine.redlineRpm,-car.engine.redlineRpm*.25,car.engine.redlineRpm*.25)),
    slipThreshold:clamp(plan.shift.slipThreshold!+q*a.slipThresholdBias,0,1),
    slipThrottle:clamp(plan.shift.slipThrottle!+q*a.slipThrottleBias,0,1)});
  return Object.freeze({...plan,launch,shift});
}

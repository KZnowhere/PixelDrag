import { vehicleRegistry } from "../vehicles/catalog";
import { playableCatalog } from "../vehicles/availability";
import type { Drivetrain, EngineDefinition, VehicleConfiguration } from "../vehicles/definitions";
import { applyConversion } from "../vehicles/fitment";
import { categories, type VehicleCategory } from "../vehicles/platform";
import { nextDriverRandom, validateDriverSeed } from "./random";

export interface OpponentConstraints {
  readonly vehicleIds?:readonly string[];
  readonly drivetrains?:readonly Drivetrain[];
  readonly categories?:readonly VehicleCategory[];
  readonly fuels?:readonly EngineDefinition["fuel"][];
  readonly maxMassKg?:number;
  /** V07 conversion kit/labor quote only. Not the price of a car, engine or gearbox. */
  readonly maxConversionCost?:number;
}
export interface OpponentRequest {
  readonly raceId:string;
  readonly slot:number;
  readonly seed:number;
  readonly constraints?:OpponentConstraints;
  /** Explicit candidate builds; omitted means all stock vehicles. No automatic upgrades in AI02. */
  readonly configurations?:readonly VehicleConfiguration[];
}
export interface OpponentVehicle {
  readonly configuration:VehicleConfiguration;
  readonly vehicleName:string;
  readonly category:VehicleCategory;
  readonly drivetrain:Drivetrain;
  readonly fuel:EngineDefinition["fuel"];
  readonly massKg:number;
  readonly conversionCost:number;
}
export interface OpponentDefinition extends OpponentVehicle {
  readonly id:string;
  readonly raceId:string;
  readonly slot:number;
  readonly displayName:string;
  readonly driverSeed:number;
}
function validateChoice<T extends string>(values:readonly T[]|undefined,allowed:readonly T[],label:string) {
  if(values!==undefined&&(!Array.isArray(values)||!Array.from(values).every(v=>allowed.includes(v))))
    throw new RangeError("Invalid opponent "+label);
}
function validateConstraints(c:OpponentConstraints) {
  validateChoice(c.vehicleIds,vehicleRegistry.listVehicles().map(v=>v.id),"vehicle IDs");
  validateChoice(c.drivetrains,["FWD","RWD","AWD"],"drivetrains");
  validateChoice(c.categories,categories,"categories");
  validateChoice(c.fuels,["petrol","diesel"],"fuels");
  if(c.maxMassKg!==undefined&&(!Number.isFinite(c.maxMassKg)||c.maxMassKg<=0))throw new RangeError("Invalid opponent mass limit");
  if(c.maxConversionCost!==undefined&&(!Number.isSafeInteger(c.maxConversionCost)||c.maxConversionCost<0))throw new RangeError("Invalid opponent conversion limit");
}
function candidate(source:VehicleConfiguration):OpponentVehicle {
  const stock=vehicleRegistry.stockConfiguration(source.vehicleId);
  const chassis=vehicleRegistry.getVehicle(source.vehicleId);
  const layout=source.layout??chassis.drivetrain;
  if(source.conversionParts!==undefined&&!Array.isArray(source.conversionParts))throw new RangeError("Invalid conversion components");
  const conversionParts=Object.freeze([...new Set(source.conversionParts??[])].sort());
  // Only known fields are copied. Mechanical state comes from the authoritative resolver.
  const configuration:VehicleConfiguration=Object.freeze({
    vehicleId:source.vehicleId,engineId:source.engineId,transmissionId:source.transmissionId,
    layout,conversionParts,
  });
  const car=vehicleRegistry.resolveConfiguration(configuration);
  const quote=applyConversion({...stock,layout:chassis.drivetrain},Number.MAX_SAFE_INTEGER,
    {engineId:configuration.engineId,transmissionId:configuration.transmissionId,layout},
    vehicleRegistry.resolveConfiguration,conversionParts);
  return Object.freeze({configuration,vehicleName:chassis.name,category:chassis.category,
    drivetrain:layout,fuel:car.engine.fuel,massKg:car.massKg,conversionCost:quote.cost});
}
const matches=<T>(allowed:readonly T[]|undefined,value:T)=>allowed===undefined||allowed.includes(value);
const key=(v:OpponentVehicle)=>JSON.stringify([v.configuration.vehicleId,v.configuration.engineId,
  v.configuration.transmissionId,v.configuration.layout,v.configuration.conversionParts]);
/** Stable, deduplicated pool; invalid supplied builds fail before random selection. */
export function eligibleOpponentVehicles(constraints:OpponentConstraints={},configurations?:readonly VehicleConfiguration[],availability=playableCatalog):readonly OpponentVehicle[] {
  validateConstraints(constraints);
  if(configurations!==undefined&&!Array.isArray(configurations))throw new RangeError("Invalid opponent configurations");
  const source=configurations??availability.listVehicles().map(v=>vehicleRegistry.stockConfiguration(v.id));
  const eligible=new Map<string,OpponentVehicle>();
  for(const config of source){
    if(!config)throw new RangeError("Invalid opponent configuration");
    // Unavailable models are not mechanically resolved during active selection.
    if(!availability.has(config.vehicleId))continue;
    const v=candidate(config);
    if(matches(constraints.vehicleIds,v.configuration.vehicleId)&&matches(constraints.drivetrains,v.drivetrain)&&
      matches(constraints.categories,v.category)&&matches(constraints.fuels,v.fuel)&&
      v.massKg<=(constraints.maxMassKg??Infinity)&&v.conversionCost<=(constraints.maxConversionCost??Infinity))
      eligible.set(key(v),v);
  }
  return Object.freeze([...eligible.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,v])=>v));
}
/** Stable non-cryptographic seed derivation; independent generation and driver streams. */
function scopedSeed(seed:number,raceId:string,slot:number,stream:string):number {
  let hash=validateDriverSeed(seed)^0x811c9dc5;
  const context=JSON.stringify([raceId,slot,stream]);
  for(let i=0;i<context.length;i++)hash=Math.imul(hash^context.charCodeAt(i),0x01000193);
  return hash>>>0;
}
export function generateOpponent(request:OpponentRequest,availability=playableCatalog):OpponentDefinition {
  const {raceId,slot,seed}=request;
  if(typeof raceId!=="string"||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(raceId))
    throw new RangeError("Invalid race identity");
  if(!Number.isSafeInteger(slot)||slot<0||slot>=Number.MAX_SAFE_INTEGER)throw new RangeError("Invalid opponent slot");
  validateDriverSeed(seed);
  const eligible=eligibleOpponentVehicles(request.constraints,request.configurations,availability);
  if(!eligible.length)throw new RangeError("No eligible opponent vehicle");
  const random=nextDriverRandom(scopedSeed(seed,raceId,slot,"vehicle"));
  const selected=eligible[Math.floor(random.value*eligible.length)];
  return Object.freeze({...selected,id:raceId+":ai:"+slot,raceId,slot,
    displayName:"Opponent "+(slot+1),driverSeed:scopedSeed(seed,raceId,slot,"driver")});
}

import { nextDriverRandom,validateDriverSeed } from "./random";
import type { LaunchSettings } from "./launch";
import type { ShiftSettings } from "./shifting";
import type { OpponentConstraints } from "./opponents";
import { playableCatalog } from "../vehicles/availability";
import { vehicleRegistry } from "../vehicles/catalog";

export type DifficultyLevel=1|2|3|4|5|6|7;
export interface DifficultyProfile {
  readonly level:DifficultyLevel; readonly name:string; readonly reactionMinTicks:number; readonly reactionMaxTicks:number;
  readonly launchRpmFraction:number; readonly clutchReleaseTicks:number; readonly shiftBiasFraction:number;
  readonly shiftErrorFraction:number; readonly throttle:number; readonly slipThreshold:number; readonly slipThrottle:number;
  readonly mistakeProbability:number; readonly tuningQuality:number; readonly conversionBudget:number; readonly rewardMultiplier:number;
  readonly vehicleIds:readonly string[];
}
// Historical calibration pools for isolated fixtures only. Production does not use these IDs.
const entry=["prototype-fwd","vector-saloon","mesa-pickup"];
const mid=[...entry,"prototype-rwd","prototype-awd-diesel","arc-sport","iron-eight","foundry-68"];
const high=[...mid,"flare-gt","apex-r","rail-special"];
function profile(level:DifficultyLevel,name:string,delay:[number,number],rpm:number,clutch:number,bias:number,error:number,
    throttle:number,slip:number,slipThrottle:number,mistake:number,quality:number,budget:number,reward:number,ids:readonly string[]):DifficultyProfile{
  return Object.freeze({level,name,reactionMinTicks:delay[0],reactionMaxTicks:delay[1],launchRpmFraction:rpm,clutchReleaseTicks:clutch,
    shiftBiasFraction:bias,shiftErrorFraction:error,throttle,slipThreshold:slip,slipThrottle,mistakeProbability:mistake,tuningQuality:quality,
    conversionBudget:budget,rewardMultiplier:reward,vehicleIds:Object.freeze([...ids])});
}
// Provisional game calibration. Settlement applies a square-root curve to these weights.
export const difficulties=Object.freeze([
  profile(1,"Rookie",[24,48],.45,15,-.16,.065,.78,.95,.75,.04,.20,0,1,entry),
  profile(2,"Easy",[18,36],.49,12,-.13,.05,.83,.88,.78,.03,.33,1000,2,entry),
  profile(3,"Normal",[14,28],.53,9,-.10,.04,.88,.80,.81,.02,.46,2500,4,mid),
  profile(4,"Hard",[10,21],.56,7,-.07,.03,.92,.74,.84,.012,.60,5000,10,mid),
  profile(5,"Expert",[7,15],.59,5,-.04,.02,.95,.70,.87,.007,.75,8000,20,high),
  profile(6,"Pro",[4,10],.62,4,-.015,.01,.98,.66,.89,.003,.90,12000,40,high),
  profile(7,"Legendary",[2,5],.64,3,0,.005,1,.62,.91,0,1,20000,100,high),
]);
export function resolveDifficulty(level:DifficultyLevel):DifficultyProfile {
  const result=difficulties.find(p=>p.level===level);
  if(!result)throw new RangeError("Invalid AI difficulty");
  return result;
}
export function difficultyPlan(level:DifficultyLevel,seed:number,redlineRpm:number){
  const p=resolveDifficulty(level);
  validateDriverSeed(seed);
  if(!Number.isFinite(redlineRpm)||redlineRpm<=0)throw new RangeError("Invalid redline");
  const a=nextDriverRandom((seed^0xa341316c)>>>0),b=nextDriverRandom(a.seed);
  const launch:LaunchSettings=Object.freeze({reactionDelayTicks:p.reactionMinTicks+Math.floor(a.value*(p.reactionMaxTicks-p.reactionMinTicks+1)),
    rpmFraction:p.launchRpmFraction,clutchReleaseTicks:p.clutchReleaseTicks,driveThrottle:p.throttle,slipThreshold:p.slipThreshold,slipThrottle:p.slipThrottle});
  const shift:ShiftSettings=Object.freeze({targetOffsetRpm:Math.round(redlineRpm*(p.shiftBiasFraction+(b.value*2-1)*p.shiftErrorFraction)),
    driveThrottle:p.throttle,slipThreshold:p.slipThreshold,slipThrottle:p.slipThrottle,mistakeProbability:p.mistakeProbability});
  return Object.freeze({profile:p,launch,shift});
}
export function difficultyConstraints(level:DifficultyLevel,c:OpponentConstraints={},availability=playableCatalog):OpponentConstraints{
  const p=resolveDifficulty(level);
  // Preserve invalid supplied IDs for the authoritative validator; do not silently sanitize.
  if(c.vehicleIds!==undefined&&(!Array.isArray(c.vehicleIds)||!Array.from(c.vehicleIds).every(id=>vehicleRegistry.listVehicles().some(v=>v.id===id))))throw new RangeError("Invalid opponent vehicle IDs");
  if(c.maxConversionCost!==undefined&&(!Number.isSafeInteger(c.maxConversionCost)||c.maxConversionCost<0))throw new RangeError("Invalid opponent conversion limit");
  const ids=availability.fixtures?p.vehicleIds:availability.listVehicles().map(v=>v.id);
  return Object.freeze({...c,vehicleIds:Object.freeze(ids.filter(id=>availability.has(id)&&(c.vehicleIds===undefined||c.vehicleIds.includes(id)))),
    maxConversionCost:Math.min(p.conversionBudget,c.maxConversionCost??Infinity)});
}

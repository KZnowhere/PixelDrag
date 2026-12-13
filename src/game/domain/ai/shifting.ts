import { clamp, torqueAtRpm, radiansPerSecondPerRpm } from "../powertrain/engine";
import { stockEcu, manifoldTargetPa, chargeFactor } from "../powertrain/induction";
import { ratioInGear } from "../powertrain/transmission";
import { vehicleRegistry } from "../vehicles/catalog";
import type { EngineDefinition,TransmissionDefinition,VehicleConfiguration } from "../vehicles/definitions";
import type { DriverPolicy } from "./driver";
import { firstGear,holdPedals } from "./launch";

export interface ShiftPoint {
  readonly gear:number;
  readonly targetRpm:number;
  readonly projectedNextRpm:number;
  readonly reason:"torqueCrossover"|"redlineMargin";
}
/** Steady-state full-throttle estimate from the same stock ECU/charge model.
 * Not a dyno measurement or a modification to engine state. */
function fullTorque(engine:EngineDefinition,rpm:number){
  const ecu=stockEcu(engine);
  const boost=manifoldTargetPa(engine,rpm,1,ecu.boostTargetPa);
  return Math.min(ecu.torqueLimitNm,torqueAtRpm(engine.torqueCurve,rpm)*chargeFactor(engine,ecu,rpm,boost));
}
export function calculateShiftPoints(engine:EngineDefinition,box:TransmissionDefinition):readonly ShiftPoint[]{
  const points:ShiftPoint[]=[];
  const min=Math.ceil(Math.max(engine.idleRpm+100,engine.redlineRpm*.70));
  const ceiling=Math.max(min,Math.floor(engine.redlineRpm*.97));
  for(let gear=1;gear<box.forwardRatios.length;gear++){
    const current=ratioInGear(box,gear),next=ratioInGear(box,gear+1);
    let targetRpm=ceiling,reason:ShiftPoint["reason"]="redlineMargin";
    // Compare steady-state wheel torque at the same shaft speed in adjacent gears.
    for(let rpm=min;rpm<ceiling;rpm+=25){
      const projected=rpm*next/current;
      if(projected<engine.idleRpm*1.15)continue;
      if(fullTorque(engine,projected)*next>fullTorque(engine,rpm)*current*1.02){
        targetRpm=rpm;reason="torqueCrossover";break;
      }
    }
    points.push(Object.freeze({gear,targetRpm,projectedNextRpm:targetRpm*next/current,reason}));
  }
  return Object.freeze(points);
}
export interface ShiftSettings {
  /** Provisional policy knob for future skill presets; no physical power multiplier. */
  readonly targetOffsetRpm?:number;
  readonly driveThrottle?:number;
  readonly slipThreshold?:number;
  readonly slipThrottle?:number;
  readonly mistakeProbability?:number;
}
export function createShiftStrategy(configuration:VehicleConfiguration,settings:ShiftSettings={}){
  const car=vehicleRegistry.resolveConfiguration(configuration),engine=car.engine,box=car.transmission;
  const offset=settings.targetOffsetRpm??0;
  if(!Number.isFinite(offset)||Math.abs(offset)>engine.redlineRpm*.25)throw new RangeError("Invalid shift RPM offset");
  const throttle=settings.driveThrottle??1,slipThreshold=settings.slipThreshold??1,slipThrottle=settings.slipThrottle??1,mistake=settings.mistakeProbability??0;
  if(![throttle,slipThreshold,slipThrottle,mistake].every(n=>Number.isFinite(n)&&n>=0&&n<=1))throw new RangeError("Invalid AI shift settings");
  const points=calculateShiftPoints(engine,box).map(p=>{
    const targetRpm=clamp(Math.round(p.targetRpm+offset),Math.ceil(engine.idleRpm+100),Math.floor(engine.redlineRpm));
    return Object.freeze({...p,targetRpm,projectedNextRpm:targetRpm*ratioInGear(box,p.gear+1)/ratioInGear(box,p.gear)});
  });
  const policy:DriverPolicy=(o,random)=>{
    if(o.phase!=="racing"&&o.phase!=="freeDrive")return holdPedals;
    if(o.gear<0||o.speedMps<-.1)return holdPedals;
    if(o.shiftRemainingS>0)return {throttle:0,brake:0,clutch:1,shifts:[]};
    if(o.gear===0)return firstGear(o);
    const point=points[o.gear-1];
    if(point&&o.rpm>=point.targetRpm){
      // Match the actual gearbox's wheel-speed over-rev check. Avoid shifting
      // solely from unloaded engine RPM while the driven wheels are too slow.
      const wheelRpm=o.drivenWheelOmega/radiansPerSecondPerRpm;
      const currentShaftRpm=wheelRpm*ratioInGear(box,o.gear);
      const nextShaftRpm=wheelRpm*ratioInGear(box,o.gear+1);
      if(currentShaftRpm>=point.targetRpm*.65&&nextShaftRpm>=engine.idleRpm*1.05&&nextShaftRpm<=engine.limiterRpm)
        return {throttle:0,brake:0,clutch:1,shifts:["shiftUp"]};
    }
    const slip=Math.max(o.frontDriveFraction>0?o.frontSlip:0,o.frontDriveFraction<1?o.rearSlip:0);
    // A seeded one-tick hesitation affects only commanded throttle, not gearbox state.
    return {throttle:throttle*(slip>slipThreshold?slipThrottle:1)*(random<mistake?.25:1),brake:0,clutch:0,shifts:[]};
  };
  return Object.freeze({points:Object.freeze(points),policy});
}

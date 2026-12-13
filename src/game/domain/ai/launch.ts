import { clamp } from "../powertrain/engine";
import type { EngineDefinition } from "../vehicles/definitions";
import type { DriverObservation } from "./driver";
import type { Pedals } from "../powertrain/assembly";
import { nextDriverRandom,validateDriverSeed } from "./random";
import { launchRpmRange } from "../burnout/staging";

export interface LaunchSettings {
  readonly burnout?: "auto"|"skip"|"perform";
  readonly reactionDelayTicks?:number;
  readonly rpmFraction?:number;
  readonly clutchReleaseTicks?:number;
  readonly driveThrottle?:number;
  readonly slipThreshold?:number;
  readonly slipThrottle?:number;
}
export function launchPlan(engine:EngineDefinition,seed:number,settings:LaunchSettings={}){
  validateDriverSeed(seed);
  const burnout=settings.burnout??"auto";
  if(!["auto","skip","perform"].includes(burnout))throw new RangeError("Invalid AI burnout mode");
  const delay=settings.reactionDelayTicks??(6+Math.floor(nextDriverRandom((seed^0x9e3779b9)>>>0).value*10));
  if(!Number.isSafeInteger(delay)||delay< -120||delay>120)throw new RangeError("Invalid AI reaction delay");
  const {min,max}=launchRpmRange(engine);
  const rpmFraction=settings.rpmFraction??.60,clutchReleaseTicks=settings.clutchReleaseTicks??3;
  const driveThrottle=settings.driveThrottle??1,slipThreshold=settings.slipThreshold??.65,slipThrottle=settings.slipThrottle??.85;
  if(!Number.isFinite(rpmFraction)||rpmFraction<.25||rpmFraction>.9||!Number.isSafeInteger(clutchReleaseTicks)||clutchReleaseTicks<1||clutchReleaseTicks>60||
    ![driveThrottle,slipThreshold,slipThrottle].every(n=>Number.isFinite(n)&&n>=0&&n<=1))throw new RangeError("Invalid AI launch settings");
  const targetRpm=clamp(Math.round(engine.redlineRpm*rpmFraction),min,max);
  return Object.freeze({burnout,reactionDelayTicks:delay,targetRpm,clutchReleaseTicks,driveThrottle,slipThreshold,slipThrottle});
}
export const holdPedals:Pedals=Object.freeze({throttle:0,brake:1,clutch:1,shifts:Object.freeze([])});
export function firstGear(o:DriverObservation):Pedals{
  return {...holdPedals,shifts:o.gear===0&&o.shiftRemainingS===0?["shiftUp"]:[]};
}
export function stagingPedals(o:DriverObservation,offset:number):Pedals{
  if(o.gear!==1||o.shiftRemainingS>0)return firstGear(o);
  return offset>=.64||o.speedMps>.35?holdPedals:{throttle:1,brake:0,clutch:0,shifts:[]};
}
export function launchPedals(o:DriverObservation,releasedTicks:number,settings:Pick<ReturnType<typeof launchPlan>,"clutchReleaseTicks"|"driveThrottle"|"slipThreshold"|"slipThrottle">={clutchReleaseTicks:3,driveThrottle:1,slipThreshold:.65,slipThrottle:.85}):Pedals{
  if(releasedTicks<0)return {...holdPedals,throttle:1};
  // Use physical pedal commands; no traction assist, wheel lock or RPM override.
  // Initial clutch ramp is short so even the diesel can leave the beam within the shared timeout.
  const slip=Math.max(o.frontDriveFraction>0?o.frontSlip:0,o.frontDriveFraction<1?o.rearSlip:0);
  return {throttle:settings.driveThrottle*(slip>settings.slipThreshold?settings.slipThrottle:1),brake:0,clutch:Math.max(0,.45*(1-releasedTicks/settings.clutchReleaseTicks)),shifts:[]};
}

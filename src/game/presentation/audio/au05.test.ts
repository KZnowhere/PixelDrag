import { describe, expect, it, vi } from "vitest";
import { kd30, kd6, kdDrag } from "../../content/components/kd";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { acquire, applyAppearance, parts, stock, toggle } from "../../domain/store";
import { emptyProgression } from "../../domain/progression";
import { fitted, conversionPreview, replace } from "../../domain/workshop";
import { parkedPowertrain, type PowertrainState } from "../../domain/powertrain/assembly";
import { advanceGearbox, type GearboxState } from "../../domain/powertrain/transmission";
import { exhaustProfile, planExhaustMix, planTransmissionMix, shiftAudioEvent, createDrivetrainAudio } from "./drivetrainAudio";

const motor={rpm:3000,throttle:.8,torqueNm:400,boostPa:100000};
const factory=()=>acquire(emptyProgression(),"truck",kairoId);
const power=(gear=1):PowertrainState=>({...parkedPowertrain(fitted(kairoId).powertrain),
  engine:{...parkedPowertrain(fitted(kairoId).powertrain).engine,...motor},gearbox:{gear,shiftRemainingS:0,missed:false},rearNm:2500});
const input={wheelOmega:20,clutch:0,level:1};
const boxState=(gear:number,missed=false):GearboxState=>({gear,missed,shiftRemainingS:0});
describe("AU05 modular exhaust and transmission audio",()=>{
 it("selects functional header independently of cosmetic tips and appearance",()=>{
   const base=factory(), tip=parts.find(p=>p.id==="titanium")!, header=parts.find(p=>p.id==="header")!;
   const cosmetic=toggle(stock(base,tip,1),base.vehicles[0],tip);
   expect(exhaustProfile(cosmetic.vehicles[0].installed)).toBe("factory");
   const painted=applyAppearance(cosmetic,cosmetic.vehicles[0],{pipe:1,hood:1});
   expect(exhaustProfile(painted.vehicles[0].installed)).toBe("factory");
   const upgraded=toggle(stock(painted,header,1),painted.vehicles[0],header);
   expect(exhaustProfile(upgraded.vehicles[0].installed)).toBe("header");
   expect(exhaustProfile(toggle(upgraded,upgraded.vehicles[0],header).vehicles[0].installed)).toBe("factory");
 });
 it("retains firing order and increases header harmonics under load",()=>{
   const a=planExhaustMix(kd30,motor,"factory",.06,1),b=planExhaustMix(kd30,motor,"header",.06,1);
   expect(a.fundamentalHz).toBe(100);expect(b.fundamentalHz).toBe(100);
   expect(b.harmonicGain).toBeGreaterThan(a.harmonicGain);expect(b.cutoffHz).toBeGreaterThan(a.cutoffHz);
   expect(planExhaustMix(kd30,{...motor,throttle:0,torqueNm:0},"header",.06,1).fundamentalGain).toBeLessThan(b.fundamentalGain);
 });
 it("attenuates extra exhaust when combustion samples are ready",()=>{
   for(const profile of ["factory","header"] as const){
     expect(planExhaustMix(kd30,motor,profile,.06,1).fundamentalGain).toBeLessThan(planExhaustMix(kd30,motor,profile,.06,0).fundamentalGain);
     expect(planExhaustMix(kd30,motor,profile,0,1).fundamentalGain).toBe(0);
   }
 });
 it("uses the actual fitted transmission and ratio",()=>{
   const base=factory(), car=base.vehicles[0], quote=conversionPreview(car,{transmissionId:kdDrag.id});
   const changed=replace(base,{...car,configuration:quote.configuration});
   const box=fitted(kairoId,changed).powertrain.transmission;
   expect(box.id).toBe(kdDrag.id);
   expect(planTransmissionMix(box,power(),input)).not.toEqual(planTransmissionMix(kd6,power(),input));
   expect(planTransmissionMix(kd6,power(2),input).whineHz).toBeLessThan(planTransmissionMix(kd6,power(1),input).whineHz);
 });
 it("has no coupled whine in neutral, invalid gear, open clutch, shift interval or stopped level",()=>{
   for(const gear of [0,99,NaN])expect(planTransmissionMix(kd6,power(gear),input).whineGain).toBe(0);
   expect(planTransmissionMix(kd6,power(),{...input,clutch:1}).whineGain).toBe(0);
   expect(planTransmissionMix(kd6,{...power(),gearbox:{gear:1,missed:false,shiftRemainingS:.1}},input).whineGain).toBe(0);
   expect(planTransmissionMix(kd6,power(),{...input,level:0}).whineGain).toBe(0);
 });
 it("models converter slip only for converter hardware under transmitted load",()=>{
   expect(planTransmissionMix(kd6,power(),input).converterGain).toBe(0);
   expect(planTransmissionMix(kdDrag,power(),input).converterGain).toBeGreaterThan(0);
   expect(planTransmissionMix(kdDrag,{...power(),rearNm:0},input).converterGain).toBe(0);
 });
 it("triggers accepted gear and missed-shift edges once using actual shift duration",()=>{
   const prev=boxState(1);
   const next=advanceGearbox(kd6,kd30,prev,{rpm:3000,wheelOmega:10,clutchPedal:1,automatic:false,shifts:["shiftUp"],shiftRpm:3800},.01);
   expect(shiftAudioEvent(kd6,prev,next,1)).toMatchObject({kind:"shift",duration:.24});
   expect(shiftAudioEvent(kdDrag,prev,boxState(2),1)).toMatchObject({kind:"shift",duration:.095});
   expect(shiftAudioEvent(kd6,undefined,next,1)).toBeNull();
   expect(shiftAudioEvent(kd6,next,next,1)).toBeNull();
   expect(shiftAudioEvent(kd6,prev,boxState(1,true),1)?.kind).toBe("missed");
   expect(shiftAudioEvent(kd6,boxState(1,true),boxState(1,true),1)).toBeNull();
   expect(shiftAudioEvent(kd6,prev,next,0)).toBeNull();
 });
 it("bounds mix values for reverse and malformed telemetry",()=>{
   for(const gear of [-1,1,6])for(const wheelOmega of [-100,0,100,NaN]){
     const t=planTransmissionMix(kd6,power(gear),{...input,wheelOmega});
     expect(Object.values(t).every(Number.isFinite)).toBe(true);
     expect(t.whineGain).toBeLessThanOrEqual(.025);
   }
 });
 it("reuses graph, triggers one shift envelope and stops all nodes on reset",()=>{
   const param=()=>({value:0,setTargetAtTime:vi.fn(),setValueAtTime:vi.fn(),cancelScheduledValues:vi.fn(),linearRampToValueAtTime:vi.fn()});
   const mkNode=()=>({connect:vi.fn(),disconnect:vi.fn()});
   const mkOsc=()=>({...mkNode(),frequency:param(),start:vi.fn(),stop:vi.fn(),type:""});
   const mkGain=()=>({...mkNode(),gain:param()});
   const osc:ReturnType<typeof mkOsc>[]=[];
   const gains:ReturnType<typeof mkGain>[]=[];
   const filter={...mkNode(),frequency:param(),Q:param(),type:""};
   const ctx={state:"running",currentTime:0,createOscillator:vi.fn(()=>{const n=mkOsc();osc.push(n);return n;}),
      createGain:vi.fn(()=>{const n=mkGain();gains.push(n);return n;}),createBiquadFilter:vi.fn(()=>filter)};
   const audio=createDrivetrainAudio(ctx as unknown as AudioContext,{} as AudioNode,{} as AudioNode);
   const update=(gear:number,running=true,identity="truck")=>audio.update(kd30,kd6,power(gear),input,"factory",.06,.5,running,identity);
   update(1);update(1);expect(osc).toHaveLength(5);
   update(2);update(2);expect(gains[4].gain.cancelScheduledValues).toHaveBeenCalledOnce();
   update(0,false);expect(osc.every(n=>n.stop.mock.calls.length===1)).toBe(true);
   update(2);expect(osc).toHaveLength(10);expect(gains[9].gain.cancelScheduledValues).not.toHaveBeenCalled();
   audio.dispose();audio.dispose();expect(osc.every(n=>n.disconnect.mock.calls.length===1)).toBe(true);
   update(2);expect(osc).toHaveLength(10);
 });
});

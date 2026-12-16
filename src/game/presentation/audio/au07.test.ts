import { describe, it, expect, vi } from "vitest";
import { audioLayerDefaults, audioLayerOptions, defaultSettings, parseSettings, effectiveVolume } from "../../application/settings";
import { createAudioMixer, effectLayers, layerVolumeKeys } from "./audioMixer";
import { createGameRuntime } from "../../application/runtime";
import { makeSave, parseSave } from "../../application/save/schema";
import { createSaveManager } from "../../application/save/manager";
import type { SaveSlot, SaveStorage } from "../../application/save/storage";
import { acquire, applyAppearance, parts, stock, toggle } from "../../domain/store";
import { emptyProgression } from "../../domain/progression";
import { fitted } from "../../domain/workshop";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { exhaustProfile } from "./drivetrainAudio";
import { planTurboMix } from "./turboAudio";
import { translate } from "../settings/i18n";

describe("AU07 independent audio settings",()=>{
 it("keeps default and parsed settings fingerprints identical to prevent duplicate autosaves",()=>{
  expect(JSON.stringify(parseSettings(defaultSettings))).toBe(JSON.stringify(defaultSettings));
 });
 it("migrates older v2 saves with neutral layer defaults without losing existing settings",()=>{
  const game=createGameRuntime();
  game.updateSettings({masterVolume:37,musicVolume:19,effectsVolume:61,language:"th"});
  const old=makeSave(game.getProgress());
  const settings=Object.fromEntries(Object.entries(old.progress.settings).filter(([key])=>!Object.hasOwn(audioLayerDefaults,key)));
  const restored=parseSave({...old,progress:{...old.progress,settings}});
  expect(restored.progress.settings).toEqual(game.getSnapshot().settings);
  expect(restored.version).toBe(2);
 });
 it.each(audioLayerOptions)("validates %s independently",(key)=>{
  for(const value of [-1,101,NaN,Infinity,1.5,"50",null])expect(()=>parseSettings({...defaultSettings,[key]:value})).toThrow();
  for(const value of [0,50,100])expect(parseSettings({...defaultSettings,[key]:value})[key]).toBe(value);
 });
 it("retains master/effects semantics and independent mute",()=>{
  const s=parseSettings({...defaultSettings,engineVolume:25,turboVolume:0});
  expect(effectiveVolume(s,"engineVolume")).toBeCloseTo(.16);
  expect(effectiveVolume(s,"turboVolume")).toBe(0);
  expect(effectiveVolume(s,"exhaustVolume")).toBeCloseTo(.64);
  expect(effectiveVolume(s,"music")).toBeCloseTo(.56);
  for(const [key] of audioLayerOptions)expect(effectiveVolume({...s,muted:true},key)).toBe(0);
 });
 it("applies each gain independently, without repeated automation on unchanged snapshots",()=>{
  const make=()=>({connect:vi.fn(),disconnect:vi.fn(),gain:{value:1,setTargetAtTime:vi.fn(function(this:{value:number},v:number){this.value=v;})}});
  const ctx={state:"running",currentTime:0,destination:{},createGain:make} as unknown as AudioContext;
  const mixer=createAudioMixer(ctx);
  const s=parseSettings({...defaultSettings,engineVolume:0,turboVolume:35,raceVolume:15,uiVolume:70});
  mixer.setSettings(s);
  for(const layer of effectLayers)expect(mixer.layers[layer].gain.value).toBe(s[layerVolumeKeys[layer]]/100);
  mixer.setSettings(s);
  expect(mixer.layers.engine.gain.setTargetAtTime).toHaveBeenCalledOnce();
  mixer.setSettings({...s,muted:true});expect(mixer.master.gain.value).toBe(0);
  mixer.setSettings(s);expect(mixer.master.gain.value).toBe(.8);
  mixer.dispose();
 });
 it("autosaves and reloads all nine controls; layer reset preserves other settings",async()=>{
  let slot:SaveSlot|null=null;
  const storage:SaveStorage={read:async()=>slot,commit:async(revision,current,backup)=>{slot={revision:revision+1,current,backup};return slot;}};
  const game=createGameRuntime(),manager=createSaveManager(game,storage),off=manager.connect();
  await manager.initialize();
  const patch=Object.fromEntries(audioLayerOptions.map(([key],i)=>[key,i*11]));
  game.updateSettings({...patch,language:"th",masterVolume:45});
  await manager.save();
  const fresh=createGameRuntime();await createSaveManager(fresh,storage).initialize();
  expect(fresh.getSnapshot().settings).toEqual(game.getSnapshot().settings);
  fresh.reset();expect(fresh.getSnapshot().settings.engineVolume).toBe(0);
  fresh.updateSettings(audioLayerDefaults);
  expect(fresh.getSnapshot().settings.masterVolume).toBe(45);
  expect(fresh.getSnapshot().settings.language).toBe("th");
  expect(fresh.getSnapshot().settings.engineVolume).toBe(100);
  off();
 });
 it("has Thai labels for every layer",()=>{
  for(const [,label] of audioLayerOptions)expect(translate("th",label)).not.toBe(label);
 });
});
describe("AU07 fitted mechanical sound integration",()=>{
 it("preserves cosmetic isolation and changes fitted induction/exhaust after individual installs and removal",()=>{
  let p=acquire(emptyProgression(),"truck",kairoId);
  const base=fitted(kairoId,p), telemetry={rpm:3000,boostPa:100000,throttle:.8};
  const baseMix=planTurboMix(base.powertrain.engine,telemetry,1);
  p=applyAppearance(p,p.vehicles[0],{hood:1,pipe:1});
  expect(planTurboMix(fitted(kairoId,p).powertrain.engine,telemetry,1)).toEqual(baseMix);
  for(const id of ["titanium","header","kd-vgt"]){
   const item=parts.find(x=>x.id===id)!;
   p=toggle(stock(p,item,1),p.vehicles[0],item);
  }
  expect(exhaustProfile(p.vehicles[0].installed)).toBe("header");
  expect(planTurboMix(fitted(kairoId,p).powertrain.engine,telemetry,1)).not.toEqual(baseMix);
  for(const id of ["header","kd-vgt"]){
   const item=parts.find(x=>x.id===id)!;p=toggle(p,p.vehicles[0],item);
  }
  expect(exhaustProfile(p.vehicles[0].installed)).toBe("factory");
  expect(planTurboMix(fitted(kairoId,p).powertrain.engine,telemetry,1)).toEqual(baseMix);
 });
});

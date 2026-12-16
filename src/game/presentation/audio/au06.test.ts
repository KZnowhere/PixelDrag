import { describe, expect, it, vi } from "vitest";
import { createGameRuntime, type GameState } from "../../application/runtime";
import { fitted } from "../../domain/workshop";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { coldAxle, contactPatch, radiusM, type AxleState } from "../../domain/physics/tire";
import { parkedVehicle } from "../../domain/physics/vehicle";
import { startTree } from "../../domain/burnout/tree";
import { idleStaging } from "../../domain/burnout/staging";
import { createTireAudio, planAxleSound, planTireMix } from "./tireAudio";
import { raceCue, raceCueSounds } from "./raceAudioCues";

const setup=fitted(kairoId), tire=setup.rearTire, parked=parkedVehicle(20);
const on={brake:0,running:true,motionComplete:false};
const spinning:AxleState={...coldAxle(20),omega:65,slip:.98,slipPowerW:85000};
const noSlip={...coldAxle(20),omega:20/radiusM(tire)};
const sum=(m:ReturnType<typeof planTireMix>)=>m.front.gain+m.rear.gain+m.roadGain+m.brakeGain;
describe("AU06 tire and road audio",()=>{
 it("does not produce tire or road noise for a stationary vehicle",()=>{
  expect(sum(planTireMix(setup,parked,on))).toBe(0);
  expect(planAxleSound({...spinning,slip:0},tire,0,8000,1).gain).toBe(0);
  expect(planAxleSound({...spinning,omega:0},tire,0,8000,1).gain).toBe(0);
 });
 it.each([["FWD",spinning,parked.rear],["RWD",parked.front,spinning],["AWD",spinning,spinning]] as const)("uses actual independent axle slip during %s",(_layout,front,rear)=>{
  const mix=planTireMix(setup,{...parked,front,rear},on);
  expect(mix.front.gain>0).toBe(front===spinning);
  expect(mix.rear.gain>0).toBe(rear===spinning);
  expect(mix.front.gain+mix.rear.gain).toBeLessThanOrEqual(.100001);
 });
 it("reacts to actual slip work produced by contactPatch, not smoke or throttle",()=>{
  const result=contactPatch(coldAxle(20),tire,0,1790,3,4500,0,3500,20,.02);
  expect(result.axle.slipPowerW).toBeGreaterThan(0);
  expect(planAxleSound(result.axle,tire,0,8000,1).gain).toBeGreaterThan(0);
  const frozen=Object.freeze({...result.axle});
  const before=JSON.stringify(frozen);
  planAxleSound(frozen,tire,0,8000,1);
  expect(JSON.stringify(frozen)).toBe(before);
 });
 it("distinguishes wheelspin from locked-wheel slide without gating on drivetrain",()=>{
  const spin=planAxleSound(spinning,tire,0,8000,1);
  const slide=planAxleSound({...spinning,omega:0,slip:-1},tire,20,8000,1);
  expect(spin.mode).toBe("spin");expect(slide.mode).toBe("slide");
  expect(slide.gain).toBeGreaterThan(0);
  expect(planAxleSound(noSlip,tire,20,8000,1).gain).toBe(0);
 });
 it("uses axle load, contact work and fitted tire compound",()=>{
  const a=planAxleSound(spinning,tire,0,8000,1);
  expect(planAxleSound(spinning,tire,0,2000,1).gain).toBeLessThan(a.gain);
  expect(planAxleSound(spinning,tire,0,0,1).gain).toBe(0);
  expect(planAxleSound({...spinning,slipPowerW:0},tire,0,8000,1).gain).toBe(0);
  expect(planAxleSound({...spinning,slipPowerW:undefined},tire,0,8000,1).gain).toBeGreaterThan(0);
  const slick=planAxleSound(spinning,{...tire,compound:"slick"},0,8000,1);
  expect(slick.hz).not.toBe(a.hz);expect(slick.gain).not.toBe(a.gain);
 });
 it("adds rolling/brake noise during movement and stays audible in runoff until motion completes",()=>{
  const vehicle={...parked,speedMps:20,front:noSlip,rear:noSlip};
  const a=planTireMix(setup,vehicle,on),b=planTireMix(setup,vehicle,{...on,brake:1});
  expect(a.roadGain).toBeGreaterThan(0);expect(a.brakeGain).toBe(0);
  expect(b.brakeGain).toBeGreaterThan(0);
  expect(sum(planTireMix(setup,vehicle,{...on,motionComplete:true}))).toBe(0);
  expect(sum(planTireMix(setup,vehicle,{...on,running:false}))).toBe(0);
 });
 it("keeps targets finite and quiet for invalid contact telemetry",()=>{
  for(const omega of [NaN,Infinity])expect(planAxleSound({...spinning,omega},tire,0,8000,1).gain).toBe(0);
  expect(sum(planTireMix(setup,{...parked,speedMps:NaN},on))).toBe(0);
  for(const omega of [-200,-20,0,20,200])for(const speed of [-50,0,50]){
   const a=planAxleSound({...spinning,omega},tire,speed,8000,1);
   expect([a.gain,a.hz,a.slipSpeedMps].every(Number.isFinite)).toBe(true);
   expect(a.gain).toBeLessThanOrEqual(.1);
  }
 });
 it("lazily reuses one bounded noise graph and disconnects all nodes on completion",()=>{
  const param=()=>({value:0,setTargetAtTime:vi.fn()});
  const mk=()=>({connect:vi.fn(),disconnect:vi.fn()});
  const nodes:ReturnType<typeof mk>[]=[];
  const node=()=>{const n=mk();nodes.push(n);return n;};
  const sources:ReturnType<typeof source>[]=[];
  function source(){return {...node(),buffer:null,loop:false,start:vi.fn(),stop:vi.fn()};}
  const ctx={state:"running",currentTime:0,sampleRate:16000,
   createBufferSource:vi.fn(()=>{const s=source();sources.push(s);return s;}),
   createBuffer:vi.fn(()=>({getChannelData:()=>new Float32Array(16000)})),
   createChannelSplitter:vi.fn(node),
   createBiquadFilter:vi.fn(()=>({...node(),type:"",frequency:param(),Q:param()})),
   createGain:vi.fn(()=>({...node(),gain:param()}))};
  const bus={} as AudioNode, audio=createTireAudio(ctx as unknown as AudioContext,bus,bus,bus);
  audio.update(setup,parked,on);expect(sources).toHaveLength(0);
  const vehicle={...parked,rear:spinning};audio.update(setup,vehicle,on);audio.update(setup,vehicle,on);
  expect(sources).toHaveLength(1);
  audio.update(setup,vehicle,{...on,motionComplete:true});
  expect(sources[0].stop).toHaveBeenCalledOnce();
  expect(nodes.every(n=>n.disconnect.mock.calls.length===1)).toBe(true);
  audio.update(setup,vehicle,on);audio.dispose();audio.dispose();audio.update(setup,vehicle,on);
  expect(sources).toHaveLength(2);expect(sources.every(s=>s.stop.mock.calls.length===1)).toBe(true);
 });
});
describe("AU06 authoritative racing cue edges",()=>{
 const idle={...createGameRuntime().getSnapshot(),status:"running" as const};
 it("plays stage entry only once and never replays an initial snapshot",()=>{
  const pre={...idle,staging:{...idleStaging,phase:"pre-stage" as const}};
  const staged={...pre,staging:{...pre.staging,phase:"staged" as const}};
  expect(raceCue(pre,undefined)).toBeNull();expect(raceCue(pre,idle)).toBe("pre-stage");
  expect(raceCue(staged,pre)).toBe("staged");expect(raceCue(staged,staged)).toBeNull();
  expect(raceCue({...staged,status:"paused"},pre)).toBeNull();
 });
 it.each(["sportsman","pro"] as const)("uses authoritative %s tree light transitions",mode=>{
  const t=startTree(mode),a={...idle,tree:{...t,elapsedTicks:30}};
  const b={...a,tree:{...a.tree,phase:"green" as const}};
  const red={...a,tree:{...a.tree,phase:"red" as const}};
  expect(raceCue(a,{...idle,tree:t})).toBe("amber");expect(raceCue(a,a)).toBeNull();
  expect(raceCue(b,a)).toBe("green");
  expect(raceCue({...b,tree:{...b.tree,phase:"launched"}},b)).toBeNull();
  expect(raceCue(red,a)).toBe("red");
  expect(raceCue({...red,status:"paused"},a)).toBe("red");
  expect(raceCue({...red,status:"paused"},{...red,status:"paused"})).toBeNull();
 });
 it("prefers match result over simultaneous finish and ignores unchanged terminal state",()=>{
  // Only phase/outcome are read by this pure presentation selector.
  const finish={...idle,race:{phase:"finished"} as GameState["race"]};
  const win={...finish,aiMatch:{phase:"complete",outcome:"player"} as GameState["aiMatch"]};
  expect(raceCue(finish,idle)).toBe("finish");expect(raceCue(win,idle)).toBe("win");
  expect(raceCue(win,win)).toBeNull();
  expect(raceCue({...win,status:"paused"},finish)).toBe("win");
  expect(raceCueSounds.green.notes).toEqual([980]);
 });
});

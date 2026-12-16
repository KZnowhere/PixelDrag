import { describe, expect, it, vi } from "vitest";
import { kd30 } from "../../content/components/kd";
import { turboSpec } from "../../domain/vehicles/dieselParts";
import { idleEngine, stepEngine } from "../../domain/powertrain/engine";
import { stockEcu } from "../../domain/powertrain/induction";
import { acquire, applyAppearance, parts, stock, toggle } from "../../domain/store";
import { emptyProgression } from "../../domain/progression";
import { fitted } from "../../domain/workshop";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { createTurboAudio, planTurboMix } from "./turboAudio";

const motor={rpm:3000,boostPa:100000,throttle:.8};
const hardware=(...ids:string[])=>({...kd30,...turboSpec(kd30,ids)});
const total=(x:ReturnType<typeof planTurboMix>)=>x.primaryGain+x.secondaryGain+x.noiseGain;
describe("AU04 turbo audio",()=>{
  it("selects fitted turbo configurations",()=>{
    const base=acquire(emptyProgression(),"truck",kairoId);
    for(const [id,max,induction] of [["",125000,"variable-geometry-turbo"],["kd-vgt",205000,"quick-vane-turbo"],["kd-big",335000,"turbocharged"],["kd-compound",500000,"compound-turbo"]] as const){
      const part=parts.find(p=>p.id===id);
      const p=part?toggle(stock(base,part,1),base.vehicles[0],part):base;
      const e=fitted(kairoId,p).powertrain.engine;
      expect(e.maxBoostPa).toBe(max);expect(e.induction).toBe(induction);
      expect(total(planTurboMix(e,{...motor,boostPa:max*.8},1))).toBeGreaterThan(0);
    }
  });
  it("isolates cosmetic appearance",()=>{
    const base=acquire(emptyProgression(),"truck",kairoId);
    const styled=applyAppearance(base,base.vehicles[0],{hood:1});
    expect(planTurboMix(fitted(kairoId,styled).powertrain.engine,motor,1)).toEqual(planTurboMix(fitted(kairoId,base).powertrain.engine,motor,1));
  });
  it("is silent for zero boost, idle and invalid inputs",()=>{
    for(const b of [0,-5000,NaN,Infinity])expect(total(planTurboMix(kd30,{...motor,boostPa:b},1))).toBe(0);
    expect(total(planTurboMix(kd30,{...motor,rpm:NaN},1))).toBe(0);
    expect(total(planTurboMix(kd30,motor,0))).toBe(0);
    expect(total(planTurboMix({...kd30,induction:"naturally-aspirated",maxBoostPa:0},motor,1))).toBe(0);
    expect(total(planTurboMix(kd30,idleEngine(kd30),1))).toBe(0);
  });
  it("responds to actual pressure and airflow",()=>{
    const low=planTurboMix(kd30,{...motor,boostPa:10000},1),high=planTurboMix(kd30,motor,1);
    expect(high.primaryHz).toBeGreaterThan(low.primaryHz);expect(high.primaryGain).toBeGreaterThan(low.primaryGain);
    expect(high.airflowM3S).toBeGreaterThan(low.airflowM3S);
    expect(planTurboMix(kd30,{...motor,boostPa:500000},1)).toEqual(planTurboMix(kd30,{...motor,boostPa:125000},1));
    expect(planTurboMix(kd30,{...motor,rpm:1500},1).airflowM3S).toBeCloseTo(high.airflowM3S/2);
  });
  it("distinguishes four profiles and compound secondary stage",()=>{
    const results=[hardware(),hardware("kd-vgt"),hardware("kd-big"),hardware("kd-compound")].map(e=>planTurboMix(e,{...motor,boostPa:e.maxBoostPa*.8},1));
    expect(new Set(results.map(x=>x.primaryHz)).size).toBe(4);
    expect(results.slice(0,3).every(x=>x.secondaryGain===0)).toBe(true);
    expect(results[3].secondaryGain).toBeGreaterThan(0);
    expect(results[3].secondaryHz).toBeGreaterThan(results[3].primaryHz);
    expect(total(results[3])).toBeGreaterThan(total(results[0]));
  });
  it("requires falling pressure for the release air tail",()=>{
    const off={...motor,boostPa:80000,throttle:.05};
    expect(planTurboMix(kd30,off,1,{...motor,boostPa:80000}).release).toBe(0);
    expect(planTurboMix(kd30,off,1,motor).release).toBeGreaterThan(0);
    expect(planTurboMix(kd30,{...off,boostPa:0},1,motor).release).toBe(0);
    expect(planTurboMix(kd30,{...off,throttle:.8},1,motor).release).toBe(0);
    expect(planTurboMix({...kd30,induction:"supercharged"},off,1,motor).release).toBe(0);
  });
  it("follows the existing simulated boost build and decay",()=>{
    const e=hardware("kd-big"), ecu={...stockEcu(e),boostTargetPa:90000};
    let state={...idleEngine(e),rpm:2600};
    const trace=[];
    for(let i=0;i<150;i++){
      const next=stepEngine(e,state,{throttle:i<90?1:0,loadNm:150,ecu},.02);
      const before=JSON.stringify(next);
      const t=planTurboMix(e,next,1,state);
      expect(JSON.stringify(next)).toBe(before);
      expect(next.boostPa).toBeLessThanOrEqual(90000);
      trace.push(t);state=next;
    }
    expect(Math.max(...trace.slice(0,90).map(t=>t.primaryGain))).toBeGreaterThan(0);
    expect(trace.at(-1)!.primaryGain).toBeLessThan(trace[89].primaryGain);
  });
  it("keeps finite bounded targets",()=>{
    for(const induction of ["variable-geometry-turbo","quick-vane-turbo","turbocharged","compound-turbo","twin-turbo","sequential-turbo","supercharged"] as const)
      for(const rpm of [750,2000,4550,12000])for(const boostPa of [1,10000,125000,500000])for(const throttle of [0,.5,1]){
        const x=planTurboMix({...kd30,induction,maxBoostPa:500000},{rpm,boostPa,throttle},1);
        expect(Object.values(x).every(Number.isFinite)).toBe(true);
        expect(total(x)).toBeLessThan(.12);
        expect(x.primaryHz).toBeLessThanOrEqual(4000);
        expect(x.secondaryHz).toBeLessThanOrEqual(5500);
      }
  });
  it("reuses the graph and releases all sources on pause and hardware changes",()=>{
    const param=()=>({value:0,setTargetAtTime:vi.fn()});
    const makeNode=()=>({connect:vi.fn(),disconnect:vi.fn()});
    const nodes:ReturnType<typeof makeNode>[]=[];
    const node=()=>{const n=makeNode();nodes.push(n);return n;};
    const makeSource=()=>({...node(),frequency:param(),start:vi.fn(),stop:vi.fn(),buffer:null,loop:false,type:""});
    const sources:ReturnType<typeof makeSource>[]=[];
    const source=()=>{const n=makeSource();sources.push(n);return n;};
    const raw={state:"running",sampleRate:16000,currentTime:0,
      createOscillator:vi.fn(source),createBufferSource:vi.fn(source),createGain:vi.fn(()=>({...node(),gain:param()})),
      createBiquadFilter:vi.fn(()=>({...node(),type:"",frequency:param(),Q:param()})),
      createBuffer:vi.fn(()=>({getChannelData:()=>new Float32Array(16000)}))};
    const turbo=createTurboAudio(raw as unknown as AudioContext,{} as AudioNode);
    turbo.update(kd30,idleEngine(kd30),1,true);
    expect(raw.createOscillator).not.toHaveBeenCalled();
    turbo.update(kd30,motor,1,true);turbo.update(kd30,{...motor,rpm:3200},1,true);
    expect(raw.createOscillator).toHaveBeenCalledTimes(2);expect(raw.createBufferSource).toHaveBeenCalledOnce();
    turbo.update(hardware("kd-compound"),motor,1,true);
    expect(sources.slice(0,3).every(n=>n.stop.mock.calls.length===1)).toBe(true);
    expect(raw.createOscillator).toHaveBeenCalledTimes(4);
    turbo.update(kd30,motor,1,false);
    expect(sources.every(n=>n.stop.mock.calls.length===1)).toBe(true);
    expect(nodes.every(n=>n.disconnect.mock.calls.length===1)).toBe(true);
    turbo.dispose();turbo.dispose();turbo.update(kd30,motor,1,true);
    expect(raw.createOscillator).toHaveBeenCalledTimes(4);
  });
});

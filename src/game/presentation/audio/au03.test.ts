import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, it, expect, vi } from "vitest";
import { audioRegistry } from "./audioAssets";
import { kdEngineAnchors, engineLoad, planEngineMix, validateEngineAnchors, createEngineAudio, type EngineAnchor } from "./engineAudio";
import type { SampleVoice } from "./samplePlayer";

const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
function fakeVoice() {
  let alive = true;
  return { isActive: () => alive, stop: vi.fn(() => { alive = false; }), setMix: vi.fn() } satisfies SampleVoice;
}
const coverage = (rpm:number, load = .5) => planEngineMix(kdEngineAnchors,rpm,load).reduce((s,a)=>s+a.weight,0);

describe("AU03 recorded engine loops", () => {
  it("commits three real local PCM WAV assets matching the allowlist", () => {
    expect(kdEngineAnchors.map(a=>a.rpm)).toEqual([739,1837,2687]);
    for (const anchor of kdEngineAnchors) {
      const a=audioRegistry.get(anchor.id)!;
      const b=readFileSync(process.cwd()+"/public"+a.path);
      expect(b.length).toBe(a.bytes);
      expect(createHash("sha256").update(b).digest("hex")).toBe(a.sha256);
      expect(b.toString("ascii",0,4)).toBe("RIFF");
      expect(b.toString("ascii",8,12)).toBe("WAVE");
      let data: Buffer|undefined, format:Buffer|undefined;
      for(let i=12;i+8<=b.length;) {
        const name=b.toString("ascii",i,i+4), size=b.readUInt32LE(i+4);
        expect(i+8+size).toBeLessThanOrEqual(b.length);
        if(name==="fmt ")format=b.subarray(i+8,i+8+size);
        if(name==="data")data=b.subarray(i+8,i+8+size);
        i+=8+size+(size%2);
      }
      expect(format?.readUInt16LE(0)).toBe(1);
      expect(format?.readUInt16LE(2)).toBe(1);
      expect(format?.readUInt32LE(4)).toBe(16000);
      expect(format?.readUInt16LE(14)).toBe(16);
      expect(data).toBeDefined();
      const pcm=data!;
      expect(pcm.length/32000).toBeGreaterThan(.4);
      expect(pcm.length/32000).toBeLessThan(.6);
      let energy=0,peak=0;
      for(let j=0;j<pcm.length;j+=2) {
        const v=pcm.readInt16LE(j)/32768;
        energy+=v*v; peak=Math.max(peak,Math.abs(v));
      }
      expect(Math.sqrt(energy/(pcm.length/2))).toBeGreaterThan(.10);
      expect(peak).toBeLessThan(.99);
      expect(Math.abs(pcm.readInt16LE(0)-pcm.readInt16LE(pcm.length-2))/32768).toBeLessThan(.1);
      expect(anchor.load).toBe("unknown");
    }
  });
  it("rejects invalid anchors and raw source IDs",()=>{
    for(const anchors of [[{id:"379914",rpm:739,load:"unknown"}],
      [{...kdEngineAnchors[0],rpm:0}],[kdEngineAnchors[0],kdEngineAnchors[0]]])
      expect(()=>validateEngineAnchors({version:1,anchors},audioRegistry)).toThrow();
  });
  it("uses the actual estimated RPM anchor and interpolates between neighbors",()=>{
    expect(planEngineMix(kdEngineAnchors,1837,.5)).toEqual([{id:"kd30_mid_1840",weight:1,rate:1,cutoff:4950}]);
    const midpoint=(1837+2687)/2, mix=planEngineMix(kdEngineAnchors,midpoint,.5);
    expect(mix.map(t=>t.id)).toEqual(["kd30_mid_1840","kd30_high_2700"]);
    expect(mix[0].weight).toBeCloseTo(.5);expect(mix[1].weight).toBeCloseTo(.5);
    expect(mix[0].rate).toBeCloseTo(midpoint/1837);
    expect(mix[1].rate).toBeCloseTo(midpoint/2687);
  });
  it("bounds pitch and falls back gracefully outside coverage",()=>{
    expect(coverage(0)).toBe(0);expect(coverage(NaN)).toBe(0);
    expect(coverage(10000)).toBe(0);
    expect(coverage(750)).toBeGreaterThan(.9);
    expect(coverage(4500)).toBeGreaterThan(.9);
    for(let rpm=400;rpm<=7000;rpm+=20){
      const m=planEngineMix(kdEngineAnchors,rpm,.5);
      expect(m.length).toBeLessThanOrEqual(2);
      expect(m.reduce((s,t)=>s+t.weight,0)).toBeLessThanOrEqual(1.000001);
      for(const t of m) {expect(t.rate).toBeGreaterThanOrEqual(.5);expect(t.rate).toBeLessThanOrEqual(1.85);}
    }
  });
  it("uses load-sensitive filtering for unknown load, supports a future measured load pair",()=>{
    expect(engineLoad(-100,0,450)).toBe(0);
    expect(engineLoad(450,1,450)).toBe(1);
    expect(engineLoad(225,.5,450)).toBeCloseTo(.5);
    expect(planEngineMix(kdEngineAnchors,1837,0)[0].cutoff).toBe(1900);
    expect(planEngineMix(kdEngineAnchors,1837,1)[0].cutoff).toBe(8000);
    const pair:EngineAnchor[]=[{id:"off",rpm:1800,load:"unloaded"},{id:"on",rpm:1800,load:"loaded"}];
    expect(planEngineMix(pair,1800,.25).map(t=>[t.id,t.weight])).toEqual([["off",.75],["on",.25]]);
    expect(planEngineMix(pair,1800,1).map(t=>t.id)).toEqual(["on"]);
  });
});

describe("AU03 live loop scheduling",()=>{
  it("returns fallback until a decoded voice is ready, then updates gain/rate without restarting",async()=>{
    const voice=fakeVoice(), play=vi.fn(async()=>voice);
    const engine=createEngineAudio({play},kdEngineAnchors,()=>0);
    expect(engine.update(1837,.4,.05,true)).toBe(0);
    expect(engine.update(1837,.4,.05,true)).toBe(0); expect(play).toHaveBeenCalledOnce();
    expect(play).toHaveBeenCalledWith("kd30_mid_1840",expect.objectContaining({loop:true,gain:0}));
    await flush();
    expect(engine.update(1837,.4,.05,true)).toBe(1);
    expect(voice.setMix).toHaveBeenLastCalledWith(expect.any(Number),1,4340);
    engine.update(1837,1,.05,true);
    expect(voice.setMix).toHaveBeenLastCalledWith(expect.closeTo(.25),1,8000);
    expect(play).toHaveBeenCalledOnce();
    expect(engine.update(1837,1,.05,false)).toBe(0);
    expect(voice.stop).toHaveBeenCalledOnce();
  });
  it("retries missing samples without disabling synthesis or spamming starts",async()=>{
    let time=0;const play=vi.fn(async()=>null);
    const e=createEngineAudio({play},kdEngineAnchors,()=>time);
    expect(e.update(1837,0,.05,true)).toBe(0);await flush();
    expect(e.update(1837,0,.05,true)).toBe(0);expect(play).toHaveBeenCalledOnce();
    time=1.1;e.update(1837,0,.05,true);await flush();expect(play).toHaveBeenCalledTimes(2);e.reset();
  });
  it("stops an asynchronously loaded stale voice after reset",async()=>{
    let complete!:(v:SampleVoice)=>void;
    const play=vi.fn(()=>new Promise<SampleVoice>(r=>{complete=r;}));
    const e=createEngineAudio({play},kdEngineAnchors,()=>0),voice=fakeVoice();
    e.update(1837,0,.05,true);e.reset();complete(voice);await flush();
    expect(voice.stop).toHaveBeenCalledOnce();
    expect(e.stats()).toEqual({active:0,pending:0});
  });
  it("fades a retired voice and retains the adjacent ready voice across RPM changes",async()=>{
    let time=0;
    const voices=new Map<string,ReturnType<typeof fakeVoice>>();
    const play=vi.fn(async(id:string)=>{const v=fakeVoice();voices.set(id,v);return v;});
    const e=createEngineAudio({play},kdEngineAnchors,()=>time);
    e.update(1837,0,.05,true);await flush();e.update(1837,0,.05,true);
    e.update(2687,0,.05,true);await flush();
    expect(voices.get("kd30_mid_1840")!.setMix).toHaveBeenLastCalledWith(0,1,1900);
    time=.2;
    expect(e.update(2687,0,.05,true)).toBe(1);
    expect(voices.get("kd30_mid_1840")!.stop).toHaveBeenCalledOnce();
    expect(play).toHaveBeenCalledTimes(2);e.reset();
  });
});

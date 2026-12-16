import loopManifest from "./engineLoops.json";
import { audioRegistry, type AudioRegistry } from "./audioAssets";
import type { SamplePlayback, SampleVoice } from "./samplePlayer";

export type LoadBand = "unknown" | "unloaded" | "loaded";
export interface EngineAnchor { readonly id: string; readonly rpm: number; readonly load: LoadBand; }
export interface EngineMixTarget { id: string; weight: number; rate: number; cutoff: number; }
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const finite = (n: number, fallback = 0) => Number.isFinite(n) ? n : fallback;
export function validateEngineAnchors(value: unknown, registry: AudioRegistry): readonly EngineAnchor[] {
  if (!value || typeof value !== "object") throw Error("Invalid engine loop manifest");
  const m = value as { version?: unknown; anchors?: unknown };
  if (m.version !== 1 || !Array.isArray(m.anchors) || m.anchors.length > 32) throw Error("Invalid engine loop manifest");
  const ids = new Set<string>(), keys = new Set<string>();
  const result = m.anchors.map((a: EngineAnchor) => {
    if (!a || typeof a.id !== "string" || !["unknown", "unloaded", "loaded"].includes(a.load) ||
      !Number.isFinite(a.rpm) || a.rpm < 400 || a.rpm > 7000 || registry.get(a.id)?.role !== "engine" ||
      ids.has(a.id) || keys.has(a.load + ":" + a.rpm)) throw Error("Invalid engine loop anchor");
    ids.add(a.id); keys.add(a.load + ":" + a.rpm);
    return Object.freeze({ id: a.id, rpm: a.rpm, load: a.load });
  });
  return Object.freeze(result.sort((a,b) => a.rpm-b.rpm));
}
export const kdEngineAnchors = validateEngineAnchors(loopManifest, audioRegistry);
export function engineLoad(torqueNm: number, throttle: number, ratedTorqueNm: number) {
  return .7 * clamp(finite(torqueNm) / Math.max(1, finite(ratedTorqueNm, 1))) + .3 * clamp(finite(throttle));
}
/** Linear coverage for complementary synth fallback; equal-power gains applied by controller. */
export function planEngineMix(anchors: readonly EngineAnchor[], rpm: number, load: number): EngineMixTarget[] {
  if (!Number.isFinite(rpm) || rpm <= 0) return [];
  load = clamp(finite(load));
  const unknown = anchors.filter(a => a.load === "unknown"), unloaded = anchors.filter(a => a.load === "unloaded"), loaded = anchors.filter(a => a.load === "loaded");
  // Only a complete measured load pair replaces unclassified donor material.
  const groups: { anchors: readonly EngineAnchor[]; weight: number; proxy: boolean }[] =
    unloaded.length && loaded.length ? [{ anchors: unloaded, weight: 1-load, proxy: false }, { anchors: loaded, weight: load, proxy: false }]
      : unknown.length ? [{ anchors: unknown, weight: 1, proxy: true }]
      : [{ anchors: unloaded, weight: 1-load, proxy: false }, { anchors: loaded, weight: load, proxy: false }];
  const result: EngineMixTarget[] = [];
  for (const group of groups) {
    if (!group.anchors.length || group.weight <= 0) continue;
    const sorted = [...group.anchors].sort((a,b)=>a.rpm-b.rpm);
    let hi = sorted.findIndex(a => a.rpm >= rpm);
    if (hi < 0) hi = sorted.length-1;
    const upper = sorted[hi], lower = hi > 0 && rpm < upper.rpm ? sorted[hi-1] : upper;
    const t = lower === upper ? 0 : clamp((rpm-lower.rpm)/(upper.rpm-lower.rpm));
    for (const [a,w] of (lower===upper ? [[upper,1]] : [[lower,1-t],[upper,t]]) as [EngineAnchor,number][]) {
      const rate = rpm/a.rpm;
      // No extreme transposition. Fade toward synthesis at pitch range boundaries.
      const confidence = clamp((rate-.50)/.15) * clamp((1.85-rate)/.15);
      const weight = w*group.weight*confidence;
      if (weight > .0001) result.push({ id:a.id, weight, rate:clamp(rate,.5,1.85), cutoff:group.proxy? 1900+6100*load : 8000 });
    }
  }
  return result;
}
type EnginePlayer = { play(id: string, options: SamplePlayback): Promise<SampleVoice | null> };
type Active = { voice: SampleVoice; retiringAt?: number; rate: number; cutoff: number };
export function createEngineAudio(player: EnginePlayer, anchors: readonly EngineAnchor[] = kdEngineAnchors, now: () => number = () => performance.now()/1000) {
  const active = new Map<string, Active>(), pending = new Map<string, object>(), failed = new Map<string,number>();
  let desired = new Map<string,EngineMixTarget>(), amplitude = 0, load = 0, generation = 0, enabled = false;
  const targetGain = (t: EngineMixTarget) => clamp(amplitude * 4 * (.85+.4*load) * Math.sqrt(t.weight));
  function reset() {
    generation++; enabled = false; desired.clear(); pending.clear(); failed.clear();
    for (const a of active.values()) a.voice.stop();
    active.clear();
  }
  function update(rpm: number, nextLoad: number, level: number, running: boolean) {
    if (!running || !Number.isFinite(level) || level <= 0) {
      // Keep loops through limiter dropouts while running; level is normally nonzero.
      if (!running) { if (enabled || active.size || pending.size) reset(); return 0; }
    }
    enabled = true; amplitude = clamp(finite(level),0,.25); load = clamp(finite(nextLoad));
    desired = new Map(planEngineMix(anchors,rpm,load).map(t=>[t.id,t]));
    const time = now();
    let coverage = 0;
    for (const [id,a] of active) {
      if (!a.voice.isActive()) { active.delete(id); continue; }
      const t = desired.get(id);
      if (t) {
        a.retiringAt=undefined; a.rate=t.rate; a.cutoff=t.cutoff;
        a.voice.setMix(targetGain(t),t.rate,t.cutoff);
        coverage+=t.weight;
      } else {
        if (a.retiringAt === undefined) { a.retiringAt=time+.12; a.voice.setMix(0,a.rate,a.cutoff); }
        if (time>=a.retiringAt) { a.voice.stop(); active.delete(id); }
      }
    }
    for (const t of desired.values()) {
      if (active.has(t.id)||pending.has(t.id)||time<(failed.get(t.id)??-Infinity)||active.size+pending.size>=6) continue;
      const token = {}, epoch = generation;
      pending.set(t.id,token);
      void player.play(t.id,{ loop:true,gain:0,playbackRate:t.rate,lowpassHz:t.cutoff }).then(voice=>{
        if (pending.get(t.id)===token) pending.delete(t.id);
        if (!enabled||epoch!==generation||!desired.has(t.id)) { voice?.stop(); return; }
        if (!voice) { failed.set(t.id,now()+1); return; }
        const current=desired.get(t.id)!;
        active.set(t.id,{voice,rate:current.rate,cutoff:current.cutoff});
        // Starts at zero. Next simulation update fades in with complementary synthesis.
      }).catch(()=>{ if (pending.get(t.id)===token) pending.delete(t.id); if(epoch===generation) failed.set(t.id,now()+1); });
    }
    return clamp(coverage);
  }
  return { update, reset, stats:()=>({active:active.size,pending:pending.size}) };
}

import type { AudioBufferCache } from "./audioBufferCache";
import type { AudioRegistry } from "./audioAssets";
import type { AudioMixer } from "./audioMixer";

export interface SamplePlayback {
  readonly gain?: number;
  readonly playbackRate?: number;
  readonly loop?: boolean;
  readonly loopStart?: number;
  readonly loopEnd?: number;
  readonly lowpassHz?: number;
}
export interface SampleVoice { stop(): void; isActive(): boolean; setMix(gain: number, rate: number, lowpassHz?: number): void; }
/** AU03+ schedules calibrated clips through this API; AU02 never plays raw candidates. */
export function createSamplePlayer(ctx: AudioContext, registry: AudioRegistry, cache: AudioBufferCache, mixer: AudioMixer) {
  const active = new Set<SampleVoice>();
  let disposed = false, epoch = 0, starting = 0;
  const play = async (id: string, options: SamplePlayback = {}): Promise<SampleVoice | null> => {
    const asset = registry.get(id);
    if (!asset || disposed || ctx.state !== "running" || active.size + starting >= 12) return null;
    const generation = epoch;
    const gain = options.gain ?? 1, rate = options.playbackRate ?? 1;
    const cutoff = options.lowpassHz;
    if (cutoff !== undefined && (!Number.isFinite(cutoff) || cutoff < 200 || cutoff > 16000)) return null;
    if (!Number.isFinite(gain) || gain < 0 || gain > 1 || !Number.isFinite(rate) || rate < .25 || rate > 4) return null;
    starting++;
    try {
      const buffer = await cache.load(id);
      if (!buffer || disposed || generation !== epoch || ctx.state !== "running" || active.size >= 12) return null;
      const start = options.loopStart ?? 0, end = options.loopEnd ?? buffer.duration;
      if (options.loop && (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end > buffer.duration)) return null;
      const source = ctx.createBufferSource(), level = ctx.createGain();
      const filter = cutoff === undefined ? undefined : ctx.createBiquadFilter();
      let stopped = false;
      const voice: SampleVoice = { isActive: () => !stopped, setMix: (nextGain, nextRate, nextCutoff) => {
        if (stopped || ctx.state === "closed") return;
        if (Number.isFinite(nextGain) && nextGain >= 0 && nextGain <= 1) level.gain.setTargetAtTime(nextGain, ctx.currentTime, .035);
        if (Number.isFinite(nextRate) && nextRate >= .25 && nextRate <= 4) source.playbackRate.setTargetAtTime(nextRate, ctx.currentTime, .025);
        if (filter && nextCutoff !== undefined && Number.isFinite(nextCutoff) && nextCutoff >= 200 && nextCutoff <= 16000)
          filter.frequency.setTargetAtTime(nextCutoff, ctx.currentTime, .04);
      }, stop: () => {
        if (stopped) return;
        stopped = true; active.delete(voice); source.onended = null;
        try { source.stop(); } catch { /* Already ended or not started. */ }
        source.disconnect(); filter?.disconnect(); level.disconnect();
      } };
      try {
        source.buffer = buffer;
        source.playbackRate.value = rate; level.gain.value = gain;
        source.loop = options.loop ?? false;
        if (source.loop) { source.loopStart = start; source.loopEnd = end; }
        if (filter) {
          filter.type = "lowpass"; filter.frequency.value = cutoff!; filter.Q.value = .707;
          source.connect(filter); filter.connect(level);
        } else source.connect(level);
        level.connect(mixer.layers[asset.role]);
        source.onended = voice.stop;
        active.add(voice); source.start();
        return voice;
      } catch { voice.stop(); return null; }
    } catch { return null; }
    finally { starting--; }
  };
  const stopAll = () => { epoch++; for (const voice of [...active]) voice.stop(); };
  return { play, stopAll, activeCount: () => active.size, dispose: () => {
    if (disposed) return;
    disposed = true; stopAll(); cache.dispose();
  } };
}

import type { GameSettings } from "../../application/settings";

export const effectLayers = ["engine", "turbo", "exhaust", "transmission", "tires", "road", "brake", "ui", "effects"] as const;
export type EffectLayer = typeof effectLayers[number];
/** Keep existing master × category volume semantics; no extra compressor or normalization in AU02. */
export function createAudioMixer(ctx: AudioContext) {
  const master = ctx.createGain(), effects = ctx.createGain(), music = ctx.createGain();
  master.gain.value = 0; effects.gain.value = 0; music.gain.value = 0;
  master.connect(ctx.destination); effects.connect(master); music.connect(master);
  const layers = Object.fromEntries(effectLayers.map(key => {
    const node = ctx.createGain();
    node.connect(effects);
    return [key, node];
  })) as Record<EffectLayer, GainNode>;
  let disposed = false;
  const setSettings = (s: GameSettings) => {
    if (disposed || ctx.state === "closed") return;
    master.gain.setTargetAtTime(s.muted ? 0 : s.masterVolume / 100, ctx.currentTime, 0.012);
    effects.gain.setTargetAtTime(s.effectsVolume / 100, ctx.currentTime, 0.012);
    music.gain.setTargetAtTime(s.musicVolume / 100, ctx.currentTime, 0.012);
  };
  return { master, effects, music, layers, setSettings, dispose: () => {
    if (disposed) return;
    disposed = true;
    Object.values(layers).forEach(n => n.disconnect());
    effects.disconnect(); music.disconnect(); master.disconnect();
  } };
}
export type AudioMixer = ReturnType<typeof createAudioMixer>;

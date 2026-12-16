import type { GameSettings, AudioLayerVolume } from "../../application/settings";

export const effectLayers = ["engine", "turbo", "exhaust", "transmission", "tires", "road", "brake", "ui", "effects"] as const;
export type EffectLayer = typeof effectLayers[number];
export const layerVolumeKeys: Readonly<Record<EffectLayer, AudioLayerVolume>> = Object.freeze({
  engine:"engineVolume", turbo:"turboVolume", exhaust:"exhaustVolume",
  transmission:"transmissionVolume", tires:"tiresVolume", road:"roadVolume",
  brake:"brakeVolume", ui:"uiVolume", effects:"raceVolume",
});
/** Master × effects × individual layer; music remains independent. */
export function createAudioMixer(ctx: AudioContext) {
  const master = ctx.createGain(), effects = ctx.createGain(), music = ctx.createGain();
  master.gain.value = 0; effects.gain.value = 0; music.gain.value = 0;
  master.connect(ctx.destination); effects.connect(master); music.connect(master);
  const layers = Object.fromEntries(effectLayers.map(key => {
    const node = ctx.createGain();
    node.connect(effects);
    return [key, node];
  })) as Record<EffectLayer, GainNode>;
  let disposed = false, previous: GameSettings | undefined;
  const setSettings = (s: GameSettings) => {
    if (disposed || ctx.state === "closed" || previous === s) return;
    master.gain.setTargetAtTime(s.muted ? 0 : s.masterVolume / 100, ctx.currentTime, 0.012);
    effects.gain.setTargetAtTime(s.effectsVolume / 100, ctx.currentTime, 0.012);
    music.gain.setTargetAtTime(s.musicVolume / 100, ctx.currentTime, 0.012);
    for (const layer of effectLayers) layers[layer].gain.setTargetAtTime(s[layerVolumeKeys[layer]] / 100, ctx.currentTime, .012);
    previous = s;
  };
  return { master, effects, music, layers, setSettings, dispose: () => {
    if (disposed) return;
    disposed = true;
    Object.values(layers).forEach(n => n.disconnect());
    effects.disconnect(); music.disconnect(); master.disconnect();
  } };
}
export type AudioMixer = ReturnType<typeof createAudioMixer>;

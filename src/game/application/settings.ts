export const controlDefaults = {
  leftHanded: false,
  automatic: true,
  autoClutch:false,
  stageAssist: true,
  vibration: false,
  reducedMotion: false,
  shake: false,
  hudDetails: true,
  controlScale: 100,
  controlOpacity: 100,
  controlSpacing: 50,
  deadzone: 12,
  resolution: 100,
  particles: 100,
  padLayout: "standard" as "standard" | "swapped",
};
export interface GameSettings extends Readonly<typeof controlDefaults> {
  readonly language: "en" | "th";
  readonly masterVolume: number;
  readonly musicVolume: number;
  readonly effectsVolume: number;
  readonly muted: boolean;
  readonly graphics: "standard" | "simple";
  readonly fpsLimit: 0 | 30 | 60;
  readonly display: "fit" | "compact";
  readonly touchControls: "auto" | "show" | "hide";
  readonly pauseOnBlur: boolean;
}
export const defaultSettings: GameSettings = Object.freeze({
  ...controlDefaults,
  language: "en",
  masterVolume: 80,
  musicVolume: 70,
  effectsVolume: 80,
  muted: false,
  graphics: "standard",
  fpsLimit: 60,
  display: "fit",
  touchControls: "show",
  pauseOnBlur: true,
});
export function parseSettings(value: unknown): GameSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid settings");
  const v: Record<string, unknown> = { ...controlDefaults, ...value };
  const choice = <T extends string | number>(key: string, options: readonly T[]): T => {
    const candidate = v[key] as T;
    if (!options.includes(candidate)) throw new Error("Invalid setting: " + key);
    return candidate;
  };
  const volume = (key: string): number => {
    const n = v[key];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > 100)
      throw new Error("Invalid volume: " + key);
    return n;
  };
  const bool = (key: string): boolean => {
    const b = v[key];
    if (typeof b !== "boolean") throw new Error("Invalid setting: " + key);
    return b;
  };
  const limited = (key: string, min: number, max: number) => {
    const n = volume(key);
    if (n < min || n > max) throw new Error("Invalid setting: " + key);
    return n;
  };
  return Object.freeze({
    leftHanded: bool("leftHanded"),
    automatic: bool("automatic"),autoClutch:bool("autoClutch"),
    stageAssist: bool("stageAssist"),
    vibration: bool("vibration"),
    reducedMotion: bool("reducedMotion"),
    shake: bool("shake"),
    hudDetails: bool("hudDetails"),
    controlScale: limited("controlScale", 80, 100),
    controlOpacity: limited("controlOpacity", 40, 100),
    controlSpacing: volume("controlSpacing"),
    deadzone: limited("deadzone", 0, 50),
    resolution: limited("resolution", 60, 100),
    particles: volume("particles"),
    padLayout: choice("padLayout", ["standard", "swapped"] as const),
    language: choice("language", ["en", "th"] as const),
    masterVolume: volume("masterVolume"),
    musicVolume: volume("musicVolume"),
    effectsVolume: volume("effectsVolume"),
    muted: bool("muted"),
    graphics: choice("graphics", ["standard", "simple"] as const),
    fpsLimit: choice("fpsLimit", [0, 30, 60] as const),
    display: choice("display", ["fit", "compact"] as const),
    touchControls: choice("touchControls", ["auto", "show", "hide"] as const),
    pauseOnBlur: bool("pauseOnBlur"),
  });
}
export function effectiveVolume(settings: GameSettings, channel: "music" | "effects"): number {
  return settings.muted
    ? 0
    : (settings.masterVolume * (channel === "music" ? settings.musicVolume : settings.effectsVolume)) / 10000;
}

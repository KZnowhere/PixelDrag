"use client";

import { KeybindingEditor } from "../input/KeybindingEditor";
import { SavePanel } from "../save/SavePanel";
import { LegacyExport } from "../save/SaveProvider";
import { ControlOptions } from "./ControlOptions";
import { Pager } from "../ui/Pixel";
import { useEffect, useRef, useState } from "react";
import { audioLayerDefaults, audioLayerOptions, effectiveVolume, type GameSettings, type AudioLayerVolume } from "../../application/settings";
import { useGameRuntime } from "../GameProvider";
import { useSettings, useTranslation } from "./useSettings";

export function SettingsPanel() {
  const categories = [
    "General",
    "Display",
    "Audio",
    "Keyboard",
    "Drive",
    "Touch",
    "Gamepad",
    "Access",
    "Saves",
  ] as const;
  const [index, select] = useState(0),
    category = categories[index];
  const runtime = useGameRuntime();
  const settings = useSettings();
  const t = useTranslation();
  const [message, setMessage] = useState("");
  const [testChannel, setTestChannel] = useState<AudioLayerVolume>("engineVolume");
  const audio = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      if (audio.current) void audio.current.close().catch(() => {});
    },
    [],
  );
  const change = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    runtime.updateSettings({ [key]: value });
    setMessage("");
  };
  const preview = async (channel: "music" | "effects" | AudioLayerVolume) => {
    setMessage("");
    try {
      const ctx = audio.current ?? (audio.current = new AudioContext());
      await ctx.resume();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = channel === "music" ? "sine" : "triangle";
      const testHz: Record<AudioLayerVolume, number> = {engineVolume:100,turboVolume:1700,exhaustVolume:80,transmissionVolume:650,tiresVolume:1450,roadVolume:280,brakeVolume:700,raceVolume:980,uiVolume:500};
      oscillator.frequency.value = channel === "music" ? 440 : channel === "effects" ? 240 : testHz[channel];
      const volume = effectiveVolume(runtime.getSnapshot().settings, channel) * 0.15;
      const start = ctx.currentTime;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.02);
      gain.gain.linearRampToValueAtTime(0, start + 0.25);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(start + 0.26);
    } catch {
      setMessage("Audio preview unavailable");
    }
  };
  return (
    <div className="workspace preferences-panel">
      <Pager
        label="category"
        index={index}
        count={categories.length}
        change={(i) => {
          select(i);
          setMessage("");
        }}
      >
        <select
          aria-label="Settings category"
          value={category}
          onChange={(e) => {
            select(categories.indexOf(e.target.value as typeof category));
            setMessage("");
          }}
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {t(c)}
            </option>
          ))}
        </select>
      </Pager>
      <section className="panel stack" aria-label={t("Game preferences")}>
        {category === "General" ? (
          <>
            <label>
              {t("Language")}
              <select
                aria-label={t("Language")}
                value={settings.language}
                onChange={(e) => change("language", e.target.value as GameSettings["language"])}
              >
                <option value="en">English</option>
                <option value="th">ไทย</option>
              </select>
            </label>
            <fieldset>
              <legend>{t("Controls")}</legend>
              <label>
                {t("Touch controls")}
                <select
                  aria-label={t("Touch controls")}
                  value={settings.touchControls}
                  onChange={(e) => change("touchControls", e.target.value as GameSettings["touchControls"])}
                >
                  <option value="auto">{t("Auto")}</option>
                  <option value="show">{t("Show")}</option>
                  <option value="hide">{t("Hide")}</option>
                </select>
              </label>
              <label className="preference-check">
                <input
                  type="checkbox"
                  checked={settings.pauseOnBlur}
                  onChange={(e) => change("pauseOnBlur", e.target.checked)}
                />
                {t("Pause when focus is lost")}
              </label>
            </fieldset>
            <button
              type="button"
              onClick={() => {
                runtime.resetSettings();
                setMessage("Preferences reset. Player progress and keybindings are unchanged.");
              }}
            >
              {t("Restore default preferences")}
            </button>
          </>
        ) : category === "Audio" ? (
          <fieldset>
            <legend>{t("Audio")}</legend>
            {(["masterVolume", "musicVolume", "effectsVolume"] as const).map((key, index) => (
              <label key={key}>
                {t(["Master volume", "Music volume", "Effects volume"][index])} <output>{settings[key]}%</output>
                <input
                  aria-label={t(["Master volume", "Music volume", "Effects volume"][index])}
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={settings[key]}
                  onChange={(e) => change(key, Number(e.target.value))}
                />
              </label>
            ))}
            <details>
              <summary>{t("Individual sound levels")}</summary>
              <div className="stack">
                {audioLayerOptions.map(([key,label])=>(
                  <label key={key}>
                    {t(label)} <output>{settings[key]}%</output>
                    <input aria-label={t(label)} type="range" min={0} max={100} step={1}
                      value={settings[key]} onChange={e=>change(key,Number(e.target.value))}/>
                  </label>
                ))}
                <label>
                  {t("Sound test channel")}
                  <select aria-label={t("Sound test channel")} value={testChannel} onChange={e=>setTestChannel(e.target.value as AudioLayerVolume)}>
                    {audioLayerOptions.map(([key,label])=><option key={key} value={key}>{t(label)}</option>)}
                  </select>
                </label>
                <button type="button" onClick={()=>void preview(testChannel)}>{t("Test selected sound level")}</button>
                <button type="button" onClick={()=>{runtime.updateSettings(audioLayerDefaults);setMessage("Sound levels reset");}}>{t("Reset individual sound levels")}</button>
                <small>{t("Test tones only; levels apply to live vehicle sounds.")}</small>
              </div>
            </details>
            <label className="preference-check">
              <input
                type="checkbox"
                checked={settings.muted}
                onChange={(e) => change("muted", e.target.checked)}
              />
              {t("Mute")}
            </label>
            <div className="save-actions">
              <button type="button" onClick={() => void preview("music")}>
                {t("Test music volume")}
              </button>
              <button type="button" onClick={() => void preview("effects")}>
                {t("Test effects volume")}
              </button>
            </div>
          </fieldset>
        ) : category === "Display" ? (
          <>
            <fieldset>
              <legend>{t("Display")}</legend>
              <label>
                {t("Graphics detail")}
                <select
                  aria-label={t("Graphics detail")}
                  value={settings.graphics}
                  onChange={(e) => change("graphics", e.target.value as GameSettings["graphics"])}
                >
                  <option value="standard">{t("Standard")}</option>
                  <option value="simple">{t("Simple")}</option>
                </select>
              </label>
              <label>
                {t("FPS limit")}
                <select
                  aria-label={t("FPS limit")}
                  value={settings.fpsLimit}
                  onChange={(e) => change("fpsLimit", Number(e.target.value) as GameSettings["fpsLimit"])}
                >
                  <option value={30}>30</option>
                  <option value={60}>60</option>
                  <option value={0}>{t("Unlimited")}</option>
                </select>
              </label>
              <label>
                {t("Viewport size")}
                <select
                  aria-label={t("Viewport size")}
                  value={settings.display}
                  onChange={(e) => change("display", e.target.value as GameSettings["display"])}
                >
                  <option value="fit">{t("Fit")}</option>
                  <option value="compact">{t("Compact")}</option>
                </select>
              </label>
            </fieldset>
            <button
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else if (document.fullscreenEnabled)
                  void document.documentElement
                    .requestFullscreen()
                    .catch(() => setMessage("Fullscreen unavailable"));
                else setMessage("Fullscreen unavailable");
              }}
            >
              Fullscreen
            </button>
          </>
        ) : category === "Keyboard" ? (
          <KeybindingEditor />
        ) : category === "Saves" ? (
          <>
            <SavePanel />
            <LegacyExport />
          </>
        ) : (
          <ControlOptions category={category} />
        )}
        {message && <p role="status">{t(message)}</p>}
      </section>
    </div>
  );
}

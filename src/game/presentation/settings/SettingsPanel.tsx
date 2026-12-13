"use client";

import { useEffect, useRef, useState } from "react";
import { effectiveVolume, type GameSettings } from "../../application/settings";
import { useGameRuntime } from "../GameProvider";
import { useSettings, useTranslation } from "./useSettings";

export function SettingsPanel() {
  const runtime = useGameRuntime();
  const settings = useSettings();
  const t = useTranslation();
  const [message, setMessage] = useState("");
  const audio = useRef<AudioContext | null>(null);
  useEffect(() => () => { if (audio.current) void audio.current.close().catch(() => {}); }, []);
  const change = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    runtime.updateSettings({ [key]: value });
    setMessage("");
  };
  const preview = async (channel: "music" | "effects") => {
    setMessage("");
    try {
      const ctx = audio.current ?? (audio.current = new AudioContext());
      await ctx.resume();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = channel === "music" ? "sine" : "triangle";
      oscillator.frequency.value = channel === "music" ? 440 : 240;
      const volume = effectiveVolume(runtime.getSnapshot().settings, channel) * .15;
      const start = ctx.currentTime;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + .02);
      gain.gain.linearRampToValueAtTime(0, start + .25);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      oscillator.start(start);
      oscillator.stop(start + .26);
    } catch { setMessage("Audio preview unavailable"); }
  };
  return (
    <section className="screen-panel preferences-panel" aria-labelledby="preferences-title">
      <h2 id="preferences-title">{t("Game preferences")}</h2>
      <p className="muted">{t("Preferences autosave locally. Display limits do not change the 60 Hz simulation.")}</p>
      <label>{t("Language")}
        <select aria-label={t("Language")} value={settings.language} onChange={e => change("language", e.target.value as GameSettings["language"])}>
          <option value="en">English</option><option value="th">ไทย</option>
        </select>
      </label>
      <p className="muted">{t("Thai translation covers navigation and settings; unfinished screens and diagnostic text may still use English.")}</p>
      <fieldset><legend>{t("Audio")}</legend>
        {(["masterVolume", "musicVolume", "effectsVolume"] as const).map((key, index) => (
          <label key={key}>{t(["Master volume", "Music volume", "Effects volume"][index])} <output>{settings[key]}%</output>
            <input type="range" min={0} max={100} step={1} value={settings[key]} onChange={e => change(key, Number(e.target.value))} />
          </label>
        ))}
        <label className="preference-check"><input type="checkbox" checked={settings.muted} onChange={e => change("muted", e.target.checked)} />{t("Mute")}</label>
        <div className="save-actions"><button type="button" onClick={() => void preview("music")}>{t("Test music volume")}</button><button type="button" onClick={() => void preview("effects")}>{t("Test effects volume")}</button></div>
        <p className="muted">{t("Audio preview only; game sound assets arrive in a later phase.")}</p>
      </fieldset>
      <fieldset><legend>{t("Display")}</legend>
        <label>{t("Graphics detail")}<select aria-label={t("Graphics detail")} value={settings.graphics} onChange={e => change("graphics", e.target.value as GameSettings["graphics"])}><option value="standard">{t("Standard")}</option><option value="simple">{t("Simple")}</option></select></label>
        <label>{t("FPS limit")}<select aria-label={t("FPS limit")} value={settings.fpsLimit} onChange={e => change("fpsLimit", Number(e.target.value) as GameSettings["fpsLimit"])}><option value={30}>30</option><option value={60}>60</option><option value={0}>{t("Unlimited")}</option></select></label>
        <label>{t("Viewport size")}<select aria-label={t("Viewport size")} value={settings.display} onChange={e => change("display", e.target.value as GameSettings["display"])}><option value="fit">{t("Fit")}</option><option value="compact">{t("Compact")}</option></select></label>
      </fieldset>
      <fieldset><legend>{t("Controls")}</legend>
        <label>{t("Touch controls")}<select aria-label={t("Touch controls")} value={settings.touchControls} onChange={e => change("touchControls", e.target.value as GameSettings["touchControls"])}><option value="auto">{t("Auto")}</option><option value="show">{t("Show")}</option><option value="hide">{t("Hide")}</option></select></label>
        <label className="preference-check"><input type="checkbox" checked={settings.pauseOnBlur} onChange={e => change("pauseOnBlur", e.target.checked)} />{t("Pause when focus is lost")}</label>
      </fieldset>
      <button type="button" onClick={() => { runtime.resetSettings(); setMessage("Preferences reset. Player progress and keybindings are unchanged."); }}>{t("Restore default preferences")}</button>
      {message && <p role="status">{t(message)}</p>}
    </section>
  );
}

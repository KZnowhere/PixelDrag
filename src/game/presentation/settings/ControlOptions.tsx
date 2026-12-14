"use client";
import type { GameSettings } from "../../application/settings";
import { useGameRuntime } from "../GameProvider";
import { useSettings } from "./useSettings";

export function ControlOptions({ category }: { category: "Touch" | "Gamepad" | "Access" | "Drive" }) {
  const r = useGameRuntime(),
    s = useSettings();
  function toggle(key: keyof GameSettings, title: string) {
    return (
      <label>
        <input
          type="checkbox"
          checked={!!s[key]}
          onChange={(e) => r.updateSettings({ [key]: e.target.checked })}
        />
        {title}
      </label>
    );
  }
  function slide(key: keyof GameSettings, title: string, min = 0, max = 100) {
    return (
      <label>
        {title} {s[key]}%
        <input
          type="range"
          min={min}
          max={max}
          value={Number(s[key])}
          onChange={(e) => r.updateSettings({ [key]: +e.target.value })}
        />
      </label>
    );
  }
  return (
    <div className="options">
      {category === "Touch" ? (
        <>
          {toggle("leftHanded", "Left-handed")}
          {toggle("vibration", "Vibration")}
          {slide("controlScale", "Scale", 80)}
          {slide("controlOpacity", "Opacity", 40)}
          {slide("controlSpacing", "Spacing")}
        </>
      ) : category === "Gamepad" ? (
        <>
          <label>
            Layout
            <select
              value={s.padLayout}
              onChange={(e) => r.updateSettings({ padLayout: e.target.value as GameSettings["padLayout"] })}
            >
              <option value="standard">Standard</option>
              <option value="swapped">Mirrored</option>
            </select>
          </label>
          {slide("deadzone", "Deadzone", 0, 50)}
          <small>
            {s.padLayout === "standard"
              ? "RT gas • LT brake • RB up • LB down"
              : "LT gas • RT brake • LB up • RB down"}
          </small>
          <small>X clutch • Y launch control • Start pause</small>
          <small>↑ ↓ focus • ← → change • A select • B back</small>
        </>
      ) : category === "Drive" ? (
        <>
          {toggle("automatic", "Automatic shifts")}
          {toggle("stageAssist", "Stage assist")}
          <small>With assist, release gas to stop. Wait for green before applying throttle.</small>
        </>
      ) : (
        <>
          {toggle("reducedMotion", "Reduced motion")}
          {toggle("shake", "Shift shake")}
          {toggle("hudDetails", "HUD details")}
          {slide("particles", "Particles")}
          {slide("resolution", "Resolution", 60)}
        </>
      )}
    </div>
  );
}

"use client";
import { useEffect } from "react";
import { useSettings } from "./useSettings";

export function SettingsEffects() {
  const settings = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    root.lang = settings.language;
    root.dataset.motion = settings.reducedMotion ? "reduced" : "normal";
    root.dataset.gameDisplay = settings.display;
    root.dataset.touchControls = settings.touchControls;
    return () => {
      root.lang = "en";
      delete root.dataset.gameDisplay;
      delete root.dataset.touchControls;
    };
  }, [settings.reducedMotion, settings.language, settings.display, settings.touchControls]);
  return null;
}

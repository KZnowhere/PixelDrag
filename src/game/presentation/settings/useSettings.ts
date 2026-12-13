"use client";
import { useSyncExternalStore } from "react";
import { useGameRuntime } from "../GameProvider";
import { translate } from "./i18n";

export function useSettings() {
  const runtime = useGameRuntime();
  const get = () => runtime.getSnapshot().settings;
  return useSyncExternalStore(runtime.subscribe, get, get);
}
export function useTranslation() {
  const { language } = useSettings();
  return (text: string) => translate(language, text);
}
export function LocalText({ text }: { text: string }) {
  return useTranslation()(text);
}

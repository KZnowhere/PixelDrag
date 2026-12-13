"use client";

import { useSyncExternalStore } from "react";
import { useGameRuntime } from "../GameProvider";

/** Select only the profile so fixed simulation ticks do not rerender profile UI. */
export function usePlayerProfile() {
  const runtime = useGameRuntime();
  const getPlayer = () => runtime.getSnapshot().player;
  return useSyncExternalStore(runtime.subscribe, getPlayer, getPlayer);
}

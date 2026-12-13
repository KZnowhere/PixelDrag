"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { isRaceHandoffOpen } from "../domain/burnout/raceHandoff";
import { isTreeWaiting } from "../domain/burnout/tree";
import { createGameRuntime, type GameRuntime } from "../application/runtime";

const RuntimeContext = createContext<GameRuntime | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [runtime] = useState(() => createGameRuntime());
  useEffect(() => {
    let frameId = 0;
    let previous: number | null = null;
    let disposed = false;
    const frame = (now: number) => {
      if (disposed) return;
      if (!document.hidden) {
        if (previous !== null) runtime.advance(now - previous);
        previous = now;
      } else {
        previous = null;
      }
      frameId = requestAnimationFrame(frame);
    };
    const onBlur = () => { if (runtime.getSnapshot().aiMatch?.phase==="running" || runtime.getSnapshot().settings.pauseOnBlur || isTreeWaiting(runtime.getSnapshot().tree) || isRaceHandoffOpen(runtime.getSnapshot().raceHandoff)) runtime.pause(); };
    const onVisibility = () => {
      previous = null;
      if (document.hidden) { runtime.discardFrameRemainder(); onBlur(); }
    };
    const off = runtime.on("stateChanged", ({ action, previous: before, current }) => {
      if (before.status !== current.status || action === "reset" || action === "vehicleSelected" || action === "progressRestored") previous = null;
    });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    frameId = requestAnimationFrame(frame);
    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      off();
    };
  }, [runtime]);
  return <RuntimeContext.Provider value={runtime}>{children}</RuntimeContext.Provider>;
}

export function useGameRuntime(): GameRuntime {
  const runtime = useContext(RuntimeContext);
  if (!runtime) throw new Error("GameProvider is required");
  return runtime;
}

export function useGameState() {
  const runtime = useGameRuntime();
  return useSyncExternalStore(runtime.subscribe, runtime.getSnapshot, runtime.getSnapshot);
}

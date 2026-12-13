"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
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
    const onVisibility = () => {
      previous = null;
      runtime.discardFrameRemainder();
    };
    const off = runtime.on("stateChanged", ({ action }) => {
      if (action !== "tick") previous = null;
    });
    document.addEventListener("visibilitychange", onVisibility);
    frameId = requestAnimationFrame(frame);
    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      document.removeEventListener("visibilitychange", onVisibility);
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

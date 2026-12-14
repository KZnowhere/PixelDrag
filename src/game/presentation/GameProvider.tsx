"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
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
    const onBlur = () => {
      if (
        runtime.getSnapshot().aiMatch?.phase === "running" ||
        runtime.getSnapshot().settings.pauseOnBlur ||
        isTreeWaiting(runtime.getSnapshot().tree) ||
        isRaceHandoffOpen(runtime.getSnapshot().raceHandoff)
      )
        runtime.pause();
    };
    const onVisibility = () => {
      previous = null;
      if (document.hidden) {
        runtime.discardFrameRemainder();
        onBlur();
      }
    };
    const off = runtime.on("stateChanged", ({ action, previous: before, current }) => {
      if (
        before.status !== current.status ||
        action === "reset" ||
        action === "vehicleSelected" ||
        action === "progressRestored"
      )
        previous = null;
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

/** Secondary UI updates at 10 Hz. Phase transitions and controls publish immediately. */
export function useRaceSummary() {
  const r = useGameRuntime();
  const read = useMemo(() => {
    let last = r.getSnapshot();
    return () => {
      const s = r.getSnapshot();
      if (
        s.tick < last.tick ||
        s.tick - last.tick >= 6 ||
        s.settings !== last.settings ||
        s.status !== last.status ||
        s.tree.phase !== last.tree.phase ||
        s.burnout.phase !== last.burnout.phase ||
        s.staging.phase !== last.staging.phase ||
        s.staging.limiterEnabled !== last.staging.limiterEnabled ||
        s.aiMatch?.ready !== last.aiMatch?.ready ||
        s.race.phase !== last.race.phase ||
        s.postRace !== last.postRace ||
        s.raceReceipt !== last.raceReceipt ||
        s.aiMatch?.phase !== last.aiMatch?.phase ||
        s.aiMatch?.postRace.phase !== last.aiMatch?.postRace.phase ||
        s.player !== last.player ||
        s.tick === 0
      )
        last = s;
      return last;
    };
  }, [r]);
  return useSyncExternalStore(r.subscribe, read, read);
}

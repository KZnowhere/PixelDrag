"use client";

import { useGameRuntime, useGameState } from "./GameProvider";

export function RuntimeDebugPanel() {
  const runtime = useGameRuntime();
  const state = useGameState();
  return (
    <section aria-label="Game runtime diagnostics">
      <p>Status: {state.status} | Tick: {state.tick} | Simulation time: {(state.elapsedMs / 1000).toFixed(3)} s</p>
      <button type="button" onClick={() => runtime.start()} disabled={state.status === "running"}>Start clock</button>{" "}
      <button type="button" onClick={() => runtime.pause()} disabled={state.status === "paused"}>Pause clock</button>{" "}
      <button type="button" onClick={() => runtime.reset()}>Reset clock</button>
    </section>
  );
}

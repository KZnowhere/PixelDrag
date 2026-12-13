"use client";
import { BURNOUT_MAX_TICKS, canPrepareBurnout } from "../../domain/burnout/session";
import { STEP_MS } from "../../application/clock";
import { useGameRuntime, useGameState } from "../GameProvider";

export function BurnoutPanel() {
  const runtime = useGameRuntime();
  const state = useGameState();
  const { burnout, vehicle } = state;
  return (
    <section className="screen-panel" aria-label="Burnout preparation">
      <h2>Burnout preparation</h2>
      <p>State: <output aria-label="Burnout phase">{burnout.phase}</output>{burnout.reason && " (" + burnout.reason + ")"}</p>
      <p>Duration: <output aria-label="Burnout duration">{(burnout.elapsedTicks * STEP_MS / 1000).toFixed(2)}</output> / {BURNOUT_MAX_TICKS * STEP_MS / 1000} s</p>
      <p>Front tire <output aria-label="Front tire temperature">{vehicle.front.temperatureC.toFixed(1)}</output> °C · Rear tire <output aria-label="Rear tire temperature">{vehicle.rear.temperatureC.toFixed(1)}</output> °C</p>
      <div className="save-actions">
        <button type="button" disabled={!canPrepareBurnout(state.status, burnout, vehicle)} onClick={runtime.prepareBurnout}>Prepare burnout</button>
        <button type="button" disabled={burnout.phase !== "ready"} onClick={runtime.beginBurnout}>Start burnout</button>
        <button type="button" disabled={burnout.phase !== "active"} onClick={runtime.finishBurnout}>Finish burnout</button>
        <button type="button" disabled={burnout.phase !== "ready"} onClick={runtime.skipBurnout}>Skip burnout</button>
        <button type="button" disabled={burnout.phase !== "ready" && burnout.phase !== "active"} onClick={runtime.cancelBurnout}>Cancel burnout</button>
      </div>
      <p className="muted">B01 lifecycle preview. Prepare at rest with the clock paused, then use the existing driving controls. No axle holding assist yet; the car may move. Finish or skip freezes the current vehicle state. Reset clock clears the session; staging is not yet available.</p>
    </section>
  );
}

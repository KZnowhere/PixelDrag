"use client";

import { useGameRuntime, useGameState } from "./GameProvider";

export function RuntimeDebugPanel() {
  const runtime = useGameRuntime();
  const state = useGameState();
  return (
    <section aria-label="Game runtime diagnostics">
      <p>Status: {state.status} | Tick: {state.tick} | Simulation time: {(state.elapsedMs / 1000).toFixed(3)} s</p>
      <p aria-label="Powertrain readings">Engine <output aria-label="Engine RPM">{Math.round(state.powertrain.engine.rpm)}</output> RPM
        {" · "}<output aria-label="Road speed">{(state.vehicle.speedMps * 3.6).toFixed(1)}</output> km/h
        {" · "}Gear {state.powertrain.gearbox.gear || "N"}
        {" · "}Boost {(state.powertrain.engine.boostPa / 1000).toFixed(0)} kPa
        {" · "}Front {state.powertrain.frontNm.toFixed(0)} N·m / Rear {state.powertrain.rearNm.toFixed(0)} N·m
        {state.powertrain.gearbox.missed && " · Shift missed"}
      </p>
      <button type="button" onClick={() => runtime.start()} disabled={state.selectedVehicleId === null || state.status === "running" || state.burnout.phase !== "idle"}>Start clock</button>{" "}
      <button type="button" onClick={() => runtime.pause()} disabled={state.status === "paused"}>Pause clock</button>{" "}
      <button type="button" onClick={() => runtime.reset()}>Reset clock</button>
    </section>
  );
}

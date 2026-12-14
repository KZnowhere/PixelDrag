"use client";
import { BURNOUT_MAX_TICKS, canPrepareBurnout } from "../../domain/burnout/session";
import { tirePreparation } from "../../domain/burnout/tirePreparation";
import { stockPhysics } from "../../domain/physics/vehicle";
import { burnoutBrakeAxles } from "../../domain/burnout/drivePolicy";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { STEP_MS } from "../../application/clock";
import { useGameRuntime, useGameState } from "../GameProvider";

export function BurnoutPanel() {
  const runtime = useGameRuntime();
  const state = useGameState();
  const { burnout, vehicle, powertrain } = state;
  const setup = stockPhysics(vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(state.selectedVehicleId ?? (() => { throw new Error("No selected vehicle"); })())));
  const drive = setup.powertrain.drive;
  const axles = burnoutBrakeAxles(drive);
  return (
    <section className="screen-panel" aria-label="Burnout preparation">
      <h2>Burnout preparation</h2>
      <p>State: <output aria-label="Burnout phase">{burnout.phase}</output>{burnout.reason && " (" + burnout.reason + ")"}</p>
      <p>Duration: <output aria-label="Burnout duration">{(burnout.elapsedTicks * STEP_MS / 1000).toFixed(2)}</output> / {BURNOUT_MAX_TICKS * STEP_MS / 1000} s</p>
      <p>Front tire <output aria-label="Front tire temperature">{vehicle.front.temperatureC.toFixed(1)}</output> °C · Rear tire <output aria-label="Rear tire temperature">{vehicle.rear.temperatureC.toFixed(1)}</output> °C</p>
      <p>Drivetrain: <output aria-label="Burnout drivetrain">{drive.layout}</output> · Preparation brake: <output aria-label="Burnout brake axles">{axles}</output></p>
      <p>Front torque <output aria-label="Burnout front torque">{powertrain.frontNm.toFixed(1)}</output> N·m · Rear torque <output aria-label="Burnout rear torque">{powertrain.rearNm.toFixed(1)}</output> N·m</p>
      <p>Front slip <output aria-label="Front tire slip">{(vehicle.front.slip * 100).toFixed(1)}</output>% · Rear slip <output aria-label="Rear tire slip">{(vehicle.rear.slip * 100).toFixed(1)}</output>%</p>
      {(["front", "rear"] as const).map(axle => {
        const prep = tirePreparation(axle === "front" ? setup.frontTire : setup.rearTire, vehicle[axle]);
        return <div key={axle}>
          <p>{axle} · {prep.compound} · <output aria-label={axle + " tire readiness"}>{prep.status}</output>
            {" · Target "}{prep.optimumC} °C · Wear {(vehicle[axle].wear * 100).toFixed(3)}%</p>
          <p>Preparation grip {(prep.preparationGrip * 100).toFixed(1)}% · Smoke feedback <output aria-label={axle + " smoke intensity"}>{(burnout.phase === "active" ? prep.smokeIntensity * 100 : 0).toFixed(0)}</output>%</p>
        </div>;
      })}
      <div className="save-actions">
        <button type="button" disabled={!canPrepareBurnout(state.status, burnout, vehicle)} onClick={runtime.prepareBurnout}>Prepare burnout</button>
        <button type="button" disabled={burnout.phase !== "ready"} onClick={runtime.beginBurnout}>Start burnout</button>
        <button type="button" disabled={burnout.phase !== "active"} onClick={runtime.finishBurnout}>Finish burnout</button>
        <button type="button" disabled={burnout.phase !== "ready"} onClick={runtime.skipBurnout}>Skip burnout</button>
        <button type="button" disabled={burnout.phase !== "ready" && burnout.phase !== "active"} onClick={runtime.cancelBurnout}>Cancel burnout</button>
      </div>
      <p className="muted">Prepare at rest with the clock paused. While active, Brake uses the indicated axle(s); throttle, clutch and shifts still use the normal physics. FWD uses rear holding, RWD uses front holding, AWD retains normal brake distribution. Holding is not guaranteed; the car may move. AWD rear-only conversion is unavailable without compatible hardware. Finish or skip freezes the current state; reset clears it. Use Begin staging after completion or skip to retain the tire and engine state.</p>
    </section>
  );
}

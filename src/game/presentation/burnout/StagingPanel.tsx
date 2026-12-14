"use client";
import { useGameRuntime,useGameState } from "../GameProvider";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { canReady, isStagingOpen, launchRpmRange, stagingPosition, PRE_STAGE_M, STAGE_M, STAGE_END_M } from "../../domain/burnout/staging";

export function StagingPanel(){
  const runtime=useGameRuntime(), state=useGameState();
  const {staging,burnout,vehicle,powertrain,tree}=state;
  const engine=vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(state.selectedVehicleId ?? (() => { throw new Error("No selected vehicle"); })())).engine;
  const range=launchRpmRange(engine);
  const canBegin=state.status==="paused" && staging.phase==="idle" && (burnout.phase==="completed" || burnout.phase==="skipped");
  const configurable=isStagingOpen(staging)&&staging.phase!=="launched"&&tree.phase==="idle";
  const position=stagingPosition(staging,vehicle.distanceM);
  return <section className="screen-panel" aria-label="Staging and launch">
    <h2>Staging and launch</h2>
    <p>State: <output aria-label="Staging phase">{staging.phase}</output>{staging.reason && " ("+staging.reason+")"}</p>
    <p>Staging travel: <output aria-label="Staging travel">{staging.phase==="idle"?"—":position.toFixed(3)}</output> m · Pre-stage {PRE_STAGE_M} m · Stage {STAGE_M}–{STAGE_END_M} m</p>
    <p>Gear {powertrain.gearbox.gear || "N"} · Engine {Math.round(powertrain.engine.rpm)} RPM · Speed {(vehicle.speedMps*3.6).toFixed(2)} km/h</p>
    <p>Front {vehicle.front.temperatureC.toFixed(1)} °C · Rear {vehicle.rear.temperatureC.toFixed(1)} °C</p>
    <label><input type="checkbox" checked={staging.limiterEnabled} disabled={!configurable} onChange={e=>runtime.configureLaunch(e.target.checked,staging.targetRpm)}/> Enable practice two-step</label>
    <label>Launch RPM <output>{staging.targetRpm || "—"}</output>
      <input type="range" aria-label="Launch RPM" min={range.min} max={range.max} step={1} value={staging.targetRpm||range.min} disabled={!configurable} onChange={e=>runtime.configureLaunch(staging.limiterEnabled,Number(e.target.value))}/>
    </label>
    <p>Limiter: <output aria-label="Launch limiter status">{staging.phase==="ready"&&staging.limiterEnabled&&tree.phase!=="green"?"active":configurable&&staging.limiterEnabled?"armed":"off"}</output></p>
    <div className="save-actions">
      <button type="button" disabled={!canBegin} onClick={runtime.beginStaging}>Begin staging</button>
      <button type="button" disabled={staging.phase!=="staged"||!canReady(staging,vehicle,powertrain)} onClick={runtime.armStaging}>Ready for launch</button>
      <button type="button" disabled={tree.phase!=="idle"||staging.phase!=="ready"||!canReady(staging,vehicle,powertrain)} onClick={runtime.releasePractice}>Release for practice</button>
      <button type="button" disabled={!isStagingOpen(staging)} onClick={runtime.cancelStaging}>Cancel staging</button>
    </div>
    <p className="muted">Finish or skip burnout, then begin staging. Shift into first and creep into the stage zone using normal pedals. Stop with wheels nearly still, select Ready, and use clutch and throttle to build RPM. Release for practice disables the two-step; release the clutch to accelerate. For timed practice, use Start tree instead; the limiter releases on green, and crossing the stage beam measures reaction time. Untimed practice remains available before starting the tree. Timed practice lasts three seconds after launch. Drag racing continues until the selected finish beam or interruption; ET and checkpoints are recorded, with no rewards. Reset clock to start over.</p>
  </section>;
}

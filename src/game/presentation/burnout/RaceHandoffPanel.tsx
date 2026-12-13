"use client";
import {useGameRuntime,useGameState} from "../GameProvider";

export function RaceHandoffPanel(){
  const runtime=useGameRuntime(),state=useGameState();
  const handoff=state.raceHandoff;
  const start=handoff.phase==="active"||handoff.phase==="stopped"?handoff.start:null;
  return <section className="screen-panel" aria-label="Race handoff preview">
    <h2>Race handoff preview</h2>
    <p>State: <output aria-label="Race handoff phase">{handoff.phase}</output></p>
    <p>Race lifecycle: <output aria-label="Race lifecycle phase">{state.race.phase}</output></p>
    {(handoff.phase==="invalid"||handoff.phase==="stopped")&&<p>Reason: {handoff.reason}</p>}
    {start&&<div>
      <p>Start reaction <output aria-label="Handoff reaction time">{(start.reactionMs/1000).toFixed(3)} s</output> · Snapshot tick {start.snapshotTick}</p>
      <p>Launch RPM {Math.round(start.powertrain.engine.rpm)} · Gear {start.powertrain.gearbox.gear} · Front {start.vehicle.front.temperatureC.toFixed(1)} °C · Rear {start.vehicle.rear.temperatureC.toFixed(1)} °C</p>
      <p>Distance beyond beam <output aria-label="Distance beyond beam">{(state.vehicle.distanceM-start.startBeamM).toFixed(3)} m</output></p>
    </div>}
    <button type="button" disabled={handoff.phase!=="active"} onClick={runtime.stopRacePreview}>Stop race preview</button>
    <p className="muted">Choose Race handoff preview in the tree controls. A valid physical departure starts continuous shared physics with no three-second practice cap. Stop, reset or change screens to end the preview. R01 lifecycle preview only. Finish-line detection is introduced in R02; no scored result yet.</p>
  </section>;
}

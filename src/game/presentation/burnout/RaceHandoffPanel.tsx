"use client";
import { QUARTER_MILE_M, quarterMileProgress } from "../../domain/racing/quarterMile";
import {useGameRuntime,useGameState} from "../GameProvider";

export function RaceHandoffPanel(){
  const runtime=useGameRuntime(),state=useGameState();
  const handoff=state.raceHandoff;
  const start=handoff.phase==="active"||handoff.phase==="stopped"?handoff.start:null;
  return <section className="screen-panel" aria-label="Race handoff preview">
    <h2>Quarter-mile race</h2>
    <p>Distance: <output aria-label="Quarter mile length">{QUARTER_MILE_M.toFixed(3)} m</output></p>
    <p>State: <output aria-label="Race handoff phase">{handoff.phase}</output></p>
    <p>Race lifecycle: <output aria-label="Race lifecycle phase">{state.race.phase}</output></p>
    {(handoff.phase==="invalid"||handoff.phase==="stopped")&&<p>Reason: {handoff.reason}</p>}
    {start&&<div>
      <p>Start reaction <output aria-label="Handoff reaction time">{(start.reactionMs/1000).toFixed(3)} s</output> · Snapshot tick {start.snapshotTick}</p>
      <p>Launch RPM {Math.round(start.powertrain.engine.rpm)} · Gear {start.powertrain.gearbox.gear} · Front {start.vehicle.front.temperatureC.toFixed(1)} °C · Rear {start.vehicle.rear.temperatureC.toFixed(1)} °C</p>
      <p>Distance beyond beam <output aria-label="Distance beyond beam">{(state.vehicle.distanceM-start.startBeamM).toFixed(3)} m</output></p>
    </div>}
    <p>Race progress: <output aria-label="Quarter mile progress">{(start?quarterMileProgress(start,state.vehicle):0).toFixed(3)} m</output></p>
    {state.race.phase==="finished"&&<p>Finished · <output aria-label="Quarter mile finish time">{(state.race.finish.etMs/1000).toFixed(3)} s</output></p>}
    <button type="button" disabled={handoff.phase!=="active"} onClick={runtime.stopRacePreview}>Stop race preview</button>
    <p className="muted">Choose Race handoff preview in the tree controls. A valid departure starts the quarter-mile race; the finish beam is 402.336 m from departure. Stop, reset or change screens to abort or clear the run. Basic finish time only; no rewards or checkpoint timing yet.</p>
  </section>;
}

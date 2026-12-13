"use client";
import { raceDistances, raceDistanceLabels, raceDistanceProgress, type RaceDistanceId } from "../../domain/racing/distances";
import { tracks, resolveTrack, type TrackId } from "../../domain/racing/tracks";
import { canConfigureRaceDistance } from "../../application/runtime";
import {useGameRuntime,useGameState} from "../GameProvider";

export function RaceHandoffPanel(){
  const runtime=useGameRuntime(),state=useGameState();
  const handoff=state.raceHandoff;
  const track=resolveTrack("trackId" in state.race?state.race.trackId:state.trackId);
  const distanceId="distanceId" in state.race?state.race.distanceId:state.raceDistanceId;
  const start=handoff.phase==="active"||handoff.phase==="stopped"?handoff.start:null;
  return <section className="screen-panel" aria-label="Race handoff preview">
    <h2>Drag race configuration</h2>
    <label>Choose track <select aria-label="Race track selection" value={track.id}
      disabled={!canConfigureRaceDistance(state)} onChange={e=>runtime.configureTrack(e.target.value as TrackId)}>
      {tracks.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
    </select></label>
    <p>Surface: <output aria-label="Selected track surface">{track.surface}</output> · Grip {track.road.grip.toFixed(2)}</p>
    <p>Ambient <output aria-label="Track ambient temperature">{track.road.ambientC} °C</output> · Surface <output aria-label="Track surface temperature">{track.trackTemperatureC} °C</output> · Air density {track.road.airDensityKgM3} kg/m³ · Rolling coefficient {track.road.rollingCoefficient}</p>
    <label>Choose distance <select aria-label="Race distance selection" value={distanceId}
      disabled={!canConfigureRaceDistance(state)} onChange={e=>runtime.configureRaceDistance(e.target.value as RaceDistanceId)}>
      {(Object.keys(raceDistances) as RaceDistanceId[]).map(id=><option key={id} value={id}>{raceDistanceLabels[id]}</option>)}
    </select></label>
    <p>Distance: <output aria-label="Selected race length">{raceDistances[distanceId].toFixed(3)} m</output></p>
    <p>State: <output aria-label="Race handoff phase">{handoff.phase}</output></p>
    <p>Race lifecycle: <output aria-label="Race lifecycle phase">{state.race.phase}</output></p>
    {(handoff.phase==="invalid"||handoff.phase==="stopped")&&<p>Reason: {handoff.reason}</p>}
    {start&&<div>
      <p>Start reaction <output aria-label="Handoff reaction time">{(start.reactionMs/1000).toFixed(3)} s</output> · Snapshot tick {start.snapshotTick}</p>
      <p>Launch RPM {Math.round(start.powertrain.engine.rpm)} · Gear {start.powertrain.gearbox.gear} · Front {start.vehicle.front.temperatureC.toFixed(1)} °C · Rear {start.vehicle.rear.temperatureC.toFixed(1)} °C</p>
      <p>Distance beyond beam <output aria-label="Distance beyond beam">{(state.vehicle.distanceM-start.startBeamM).toFixed(3)} m</output></p>
    </div>}
    <p>Race progress: <output aria-label="Race distance travelled">{(start?raceDistanceProgress(distanceId,start,state.vehicle):0).toFixed(3)} m</output></p>
    {state.race.phase==="finished"&&<p>Finished · <output aria-label="Race finish time">{(state.race.finish.etMs/1000).toFixed(3)} s</output></p>}
    <button type="button" disabled={handoff.phase!=="active"} onClick={runtime.stopRacePreview}>Stop race preview</button>
    <p className="muted">Choose Race handoff preview in the tree controls. Choose a track and distance before preparing the car. A valid departure starts the selected race; the finish beam is measured from departure. Reset clock unlocks track and distance selection for the next run. Stop, reset or change screens to abort or clear the run. Basic finish time only; no rewards or checkpoint timing yet.</p>
  </section>;
}

"use client";
import { raceDistances, raceDistanceLabels, raceDistanceProgress, type RaceDistanceId } from "../../domain/racing/distances";
import { tracks, resolveTrack, type TrackId } from "../../domain/racing/tracks";
import { applicableCheckpoints } from "../../domain/racing/timing";
import { canConfigureRaceDistance } from "../../application/runtime";
import {useGameRuntime,useGameState} from "../GameProvider";

const seconds=(ms:number|null)=>ms===null?"—":(ms/1000).toFixed(3)+" s";
const speed=(mps:number|null)=>mps===null?"—":(mps*3.6).toFixed(2)+" km/h";

export function RaceHandoffPanel(){
  const runtime=useGameRuntime(),state=useGameState();
  const handoff=state.raceHandoff;
  const track=resolveTrack("trackId" in state.race?state.race.trackId:state.trackId);
  const distanceId="distanceId" in state.race?state.race.distanceId:state.raceDistanceId;
  const start=handoff.phase==="active"||handoff.phase==="stopped"?handoff.start:null;
  const timing="timing" in state.race?state.race.timing:null;
  const reaction=timing?.reactionMs??(state.race.phase==="invalid"?state.race.reactionMs:null);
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
    <p>RT <output aria-label="Race timing RT">{seconds(reaction)}</output> · ET <output aria-label="Race timing ET">{seconds(timing?.elapsedMs??null)}</output> · RT + ET <output aria-label="Race timing total">{seconds(timing?.totalMs??null)}</output></p>
    {state.race.phase==="aborted"&&<p>Partial timing only; no valid finish.</p>}
    {state.race.phase==="finished"&&<p>Finished · <output aria-label="Race finish time">{seconds(state.race.finish.etMs)}</output> · Finish speed {speed(state.race.finish.finishSpeedMps)} · Trap speed {speed(state.race.finish.trapSpeedMps)}</p>}
    <div style={{overflowX:"auto"}}>
      <table aria-label="Race checkpoint timings">
        <thead><tr><th scope="col">Checkpoint</th><th scope="col">ET</th><th scope="col">Crossing speed</th><th scope="col">Trap speed</th></tr></thead>
        <tbody>{applicableCheckpoints(distanceId).map(checkpoint=>{
          const split=timing?.splits.find(s=>s.id===checkpoint.id);
          return <tr key={checkpoint.id}><th scope="row">{checkpoint.label}</th><td>{seconds(split?.etMs??null)}</td><td>{speed(split?.crossingSpeedMps??null)}</td><td>{speed(split?.trapSpeedMps??null)}</td></tr>;
        })}</tbody>
      </table>
    </div>
    <p className="muted">Trap speed averages the preceding 66 ft at applicable mile-fraction beams; missing or not applicable readings are shown as —.</p>
    <button type="button" disabled={handoff.phase!=="active"} onClick={runtime.stopRacePreview}>Stop race preview</button>
    <p className="muted">Choose Race handoff preview in the tree controls. Choose a track and distance before preparing the car. A valid departure starts the selected race; the finish beam is measured from departure. Reset clock unlocks track and distance selection for the next run. Stop, reset or change screens to abort or clear the run. RT, ET and checkpoint timing are available for valid race launches; no rewards or saved history yet.</p>
  </section>;
}

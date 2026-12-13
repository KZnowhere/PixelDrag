"use client";
import {useGameRuntime,useGameState} from "../GameProvider";
import {tracks,raceDistances,distanceLabels,resolveTrack,type DistanceId} from "../../domain/racing/tracks";
import {vehicleRegistry} from "../../domain/vehicles/catalog";

export function RacePanel(){
  const runtime=useGameRuntime(),state=useGameState();
  const {race,raceSelection,vehicle,powertrain}=state;
  const track=resolveTrack(raceSelection);
  const unlocked=state.status==="paused"&&state.tick===0&&state.burnout.phase==="idle";
  const run="run" in race?race.run:null;
  const distance=run?Math.min(track.distanceM,Math.max(0,vehicle.distanceM-run.start.startBeamM)):0;
  const engine=vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(state.selectedVehicleId)).engine;
  const rt=run?.start.reactionMs??state.tree.reactionMs;
  const spinning=Math.max(Math.abs(vehicle.front.slip),Math.abs(vehicle.rear.slip))>.15;
  return <section className="screen-panel race-panel" aria-label="Drag race">
    <h2>Drag racing</h2>
    <div className="race-config">
      <label>Track <select aria-label="Race track" value={raceSelection.trackId} disabled={!unlocked} onChange={e=>runtime.configureRace({...raceSelection,trackId:e.target.value})}>
        {tracks.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <label>Distance <select aria-label="Race distance" value={raceSelection.distanceId} disabled={!unlocked} onChange={e=>runtime.configureRace({...raceSelection,distanceId:e.target.value as DistanceId})}>
        {(Object.keys(raceDistances) as DistanceId[]).map(d=><option key={d} value={d}>{distanceLabels[d]} — {raceDistances[d]} m</option>)}</select></label>
    </div>
    <p>{track.definition.surface} · Grip {track.definition.road.grip.toFixed(2)} · Ambient {track.definition.road.ambientC} °C · Air density {track.definition.road.airDensityKgM3} kg/m³</p>
    <p>Race state: <output aria-label="Race state">{race.phase}</output>{(race.phase==="invalid"||race.phase==="aborted")&&" ("+race.reason+")"}</p>
    <div className="race-hud">
      <div><span>Speed</span><strong>{(vehicle.speedMps*3.6).toFixed(1)} <small>km/h</small></strong></div>
      <div><span>RPM {powertrain.engine.rpm>=engine.redlineRpm*.95?"· SHIFT":""}</span><strong>{Math.round(powertrain.engine.rpm)}</strong><meter min={0} max={engine.limiterRpm} low={engine.redlineRpm*.75} high={engine.redlineRpm*.95} optimum={engine.idleRpm} value={powertrain.engine.rpm}/></div>
      <div><span>Gear</span><strong>{powertrain.gearbox.gear===0?"N":powertrain.gearbox.gear===-1?"R":powertrain.gearbox.gear}</strong></div>
      <div><span>Boost</span><strong>{(powertrain.engine.boostPa/1000).toFixed(1)} <small>kPa</small></strong></div>
      <div><span>ET (seconds)</span><strong><output aria-label="Race elapsed time">{run?(run.elapsedMs/1000).toFixed(3):"—"}</output></strong></div>
      <div><span>RT (seconds)</span><strong>{rt===null?"—":(rt/1000).toFixed(3)}</strong></div>
    </div>
    <label>Race progress <progress aria-label="Race progress" value={distance} max={track.distanceM}/></label>
    <p><output aria-label="Race distance travelled">{distance.toFixed(2)}</output> / {track.distanceM} m · Remaining {(track.distanceM-distance).toFixed(2)} m</p>
    <p>Throttle {(powertrain.engine.throttle*100).toFixed(0)}% · {spinning?"Wheelspin":"Traction"} · Front {vehicle.front.temperatureC.toFixed(1)} °C / Rear {vehicle.rear.temperatureC.toFixed(1)} °C</p>
    <p>Two-step {state.staging.phase==="ready"&&state.staging.limiterEnabled&&state.tree.phase!=="green"?"active":"off"} · Nitrous not installed · Solo run (AI in P06)</p>
    <p className="muted">Select track and distance before preparing the car. Choose Race handoff preview in the tree, stage and launch. Timing starts at the departure beam; finish stops the simulation. Existing keyboard and touch pedals remain available. Reset clock for another run; track selection is retained in this session.</p>
  </section>;
}

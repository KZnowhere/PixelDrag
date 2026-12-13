"use client";
import {useState,memo} from "react";
import {useGameState} from "../GameProvider";
import type {RaceSample} from "../../domain/racing/telemetry";
const channels=[
  {id:"rpm",label:"RPM",scale:1},{id:"speedMps",label:"Speed (km/h)",scale:3.6},
  {id:"accelerationMps2",label:"Acceleration (m/s²)",scale:1},{id:"boostPa",label:"Boost (kPa)",scale:.001},
  {id:"gear",label:"Gear",scale:1},{id:"throttle",label:"Throttle (%)",scale:100},
  {id:"frontSlip",label:"Front slip (%)",scale:100},{id:"rearSlip",label:"Rear slip (%)",scale:100},
  {id:"frontTempC",label:"Front tire (°C)",scale:1},{id:"rearTempC",label:"Rear tire (°C)",scale:1},
] as const;
const time=(ms:number|null)=>ms===null?"—":(ms/1000).toFixed(3)+" s";
const speed=(mps:number|null)=>mps===null?"—":(mps*3.6).toFixed(2)+" km/h";
const TelemetryChart=memo(function TelemetryChart({samples}:{samples:readonly RaceSample[]}){
  const [channel,setChannel]=useState("speedMps");
  const metric=channels.find(c=>c.id===channel)??channels[1];
  const values=samples.map(s=>s[metric.id]*metric.scale);
  const min=Math.min(0,...values),max=Math.max(min+1,...values);
  const end=Math.max(1,samples.at(-1)?.etMs??1);
  const path=samples.map((s,i)=>(i?"L":"M")+(42+s.etMs/end*308)+" "+(150-(values[i]-min)/(max-min)*128)).join(" ");
  return <div className="race-chart">
    <label>Telemetry <select aria-label="Telemetry channel" value={channel} onChange={e=>setChannel(e.target.value)}>{channels.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
    <svg viewBox="0 0 370 180" role="img" aria-label={metric.label+" over elapsed time"}>
      <title>{metric.label} over elapsed time</title>
      {[0,.25,.5,.75,1].map(f=><g key={f}><line x1="42" y1={150-f*128} x2="350" y2={150-f*128} stroke="currentColor" opacity=".2"/><text x="38" y={154-f*128} textAnchor="end" fontSize="9" fill="currentColor">{(min+f*(max-min)).toFixed(1)}</text></g>)}
      <path d={path} fill="none" stroke="#f4cb75" strokeWidth="1.5"/>
      <text x="42" y="169" fontSize="10" fill="currentColor">0 s</text><text x="350" y="169" textAnchor="end" fontSize="10" fill="currentColor">{(end/1000).toFixed(2)} s</text>
    </svg>
    <p className="muted">{samples.length} samples · 10 Hz plus boundary snapshots; final sample is the first physics tick after finish, not the interpolated result.</p>
  </div>;
});
export function RaceResults(){
  const {race}=useGameState();
  if(race.phase==="invalid")return <section className="screen-panel" aria-label="Race results"><h2>Invalid run</h2><p>{race.reason} · RT {time(race.reactionMs)}. No finished time.</p></section>;
  if(race.phase!=="finished"&&race.phase!=="aborted")return null;
  const {run}=race;
  const result=race.phase==="finished"?race.result:null;
  return <section className="screen-panel" aria-label="Race results">
    <h2>{result?"Race results":"Aborted run"}</h2>
    <p>{run.track.definition.name} · {run.track.distanceM} m · {result?"Finished":race.phase==="aborted"?race.reason:""}</p>
    {result?<div className="race-hud"><div><span>Elapsed time</span><strong><output aria-label="Finish ET">{time(result.etMs)}</output></strong></div><div><span>Reaction</span><strong>{time(result.reactionMs)}</strong></div><div><span>Green to finish</span><strong>{time(result.totalMs)}</strong></div><div><span>Trap speed</span><strong>{speed(result.trapMps)}</strong></div><div><span>Finish speed</span><strong>{speed(result.finishSpeedMps)}</strong></div></div>:<p>No official finish time.</p>}
    <div className="race-table"><table><thead><tr><th>Checkpoint</th><th>ET</th><th>Crossing speed</th><th>Trap speed</th></tr></thead>
      <tbody>{run.splits.map(s=><tr key={s.id}><td>{s.label}</td><td>{time(s.etMs)}</td><td>{speed(s.speedMps)}</td><td>{speed(s.trapMps)}</td></tr>)}</tbody></table></div>
    <p>Departure to 100 km/h: {time(run.metrics.hundredMs)} · Departure to 200 km/h: {time(run.metrics.twoHundredMs)} · 100–200: {time(run.metrics.hundredMs!==null&&run.metrics.twoHundredMs!==null?run.metrics.twoHundredMs-run.metrics.hundredMs:null)}</p>
    <p>Peak speed {speed(run.metrics.maxSpeedMps)} · Peak acceleration {run.metrics.maxAccelerationMps2.toFixed(2)} m/s² · Launch RPM {Math.round(run.metrics.launchRpm)} · Estimated wheelspin {time(run.metrics.wheelspinMs)}</p>
    <details><summary>Shift events ({run.shifts.length})</summary>{run.shifts.map((s,i)=><p key={i}>{time(s.etMs)} · {s.from} → {s.to} · {Math.round(s.rpm)} RPM</p>)}</details>
    <TelemetryChart samples={run.samples}/>
    <p className="muted">Solo simulation result only. No ranking, payout or durable history in P05. Trap speed is the average over the final 66 ft before each applicable beam.</p>
  </section>;
}

"use client";
import {useState} from "react";
import {useGameRuntime,useGameState} from "../GameProvider";
import {resolveTrack} from "../../domain/racing/tracks";
import {resolveRaceDistance} from "../../domain/racing/distances";
import {checkpoints} from "../../domain/racing/timing";
import {arePostRaceResultsReady} from "../../domain/racing/postRace";
import {RacePayout} from "./RunSummary";
import type {RaceSample,RaceTelemetry} from "../../domain/racing/telemetry";

const channels=[
  {id:"speedMps",label:"Speed (km/h)",scale:3.6},{id:"rpm",label:"RPM",scale:1},
  {id:"accelerationMps2",label:"Acceleration (m/s²)",scale:1},{id:"boostPa",label:"Boost (kPa)",scale:.001},
  {id:"gear",label:"Gear",scale:1,step:true},{id:"throttle",label:"Throttle command (%)",scale:100,step:true},
  {id:"brake",label:"Brake command (%)",scale:100,step:true},{id:"clutch",label:"Clutch pedal (%)",scale:100,step:true},
  {id:"engineThrottle",label:"Engine throttle (%)",scale:100},{id:"engineTempC",label:"Engine temperature (°C)",scale:1},
  {id:"frontTempC",label:"Front tire (°C)",scale:1},{id:"rearTempC",label:"Rear tire (°C)",scale:1},
  {id:"frontWear",label:"Front wear (%)",scale:100},{id:"rearWear",label:"Rear wear (%)",scale:100},
  {id:"frontSlip",label:"Front slip (%)",scale:100},{id:"rearSlip",label:"Rear slip (%)",scale:100},
  {id:"distanceM",label:"Distance (m)",scale:1},
] as const;
const time=(ms:number|null)=>ms===null?"—":(ms/1000).toFixed(3)+" s";
const speed=(mps:number|null)=>mps===null?"—":(mps*3.6).toFixed(2)+" km/h";
const gear=(g:number)=>g===0?"N":g===-1?"R":String(g);
export function TelemetryChart({samples,officialEt}:{samples:readonly RaceSample[];officialEt:number}){
  const [channel,setChannel]=useState("speedMps");
  const [index,setIndex]=useState<number|null>(null);
  const metric=channels.find(c=>c.id===channel)??channels[0];
  const values=samples.map(s=>s[metric.id]*metric.scale);
  const min=Math.min(0,...values),max=Math.max(min+1,...values);
  const end=Math.max(1,samples.at(-1)?.etMs??1);
  const x=(ms:number)=>54+ms/end*306;
  const y=(value:number)=>154-(value-min)/(max-min)*126;
  const path=samples.map((s,i)=>i===0?"M"+x(s.etMs)+" "+y(values[i]):"step" in metric?"H"+x(s.etMs)+" V"+y(values[i]):"L"+x(s.etMs)+" "+y(values[i])).join(" ");
  const current=Math.max(0,Math.min(samples.length-1,index??samples.length-1));
  const selected=samples[current];
  return <div className="telemetry-chart">
    <label>Telemetry channel <select aria-label="Race telemetry channel" value={channel} onChange={e=>setChannel(e.target.value)}>{channels.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
    <svg viewBox="0 0 380 186" role="img" aria-label={metric.label+" versus elapsed time"}>
      <title>{metric.label} versus elapsed time</title>
      {[0,.25,.5,.75,1].map(f=><g key={f}><line x1="54" x2="360" y1={154-f*126} y2={154-f*126} stroke="currentColor" opacity=".2"/><text x="50" y={158-f*126} textAnchor="end" fill="currentColor" fontSize="9">{(min+f*(max-min)).toFixed(1)}</text></g>)}
      <path d={path} fill="none" stroke="#f4cb75" strokeWidth="1.5"/>
      <line x1={x(officialEt)} x2={x(officialEt)} y1="28" y2="154" stroke="#9ca3af" strokeDasharray="3 3"/>
      {selected&&<circle cx={x(selected.etMs)} cy={y(values[current])} r="3" fill="#f4cb75"/>}
      <text x="54" y="174" fontSize="10" fill="currentColor">0 s</text><text x="360" y="174" textAnchor="end" fontSize="10" fill="currentColor">{(end/1000).toFixed(3)} s</text>
    </svg>
    {selected&&<><label>Inspect sample <input aria-label="Inspect telemetry sample" type="range" min={0} max={samples.length-1} value={current} onChange={e=>setIndex(Number(e.target.value))}/></label>
      <p><output aria-label="Telemetry sample reading">{time(selected.etMs)} · {metric.label}: {values[current].toFixed(3)}</output></p></>}
    <p className="muted">{samples.length} snapshots · 10 Hz plus first/last tick. Dashed line: official timing cutoff. Final raw snapshot may be up to one tick after the finish. Lines are display guides; rapid input changes between samples may not be visible.</p>
  </div>;
}
function Performance({telemetry:t,et}:{telemetry:RaceTelemetry;et:number}){
  const first=t.samples[0],last=t.last;
  return <>
    <div className="race-result-grid">
      <div><span>Departure to 100 km/h</span><strong>{time(t.hundredMs)}</strong></div>
      <div><span>Departure to 200 km/h</span><strong>{time(t.twoHundredMs)}</strong></div>
      <div><span>100–200 km/h</span><strong>{time(t.hundredMs!==null&&t.twoHundredMs!==null&&t.twoHundredMs>=t.hundredMs?t.twoHundredMs-t.hundredMs:null)}</strong></div>
      <div><span>Peak forward speed</span><strong>{speed(t.peakSpeedMps)}</strong></div>
      <div><span>Peak acceleration</span><strong>{t.peakAccelerationMps2.toFixed(2)} m/s²</strong></div>
      <div><span>Estimated wheelspin</span><strong>{time(t.wheelspinMs)}</strong></div>
      <div><span>Launch snapshot RPM</span><strong>{Math.round(first.rpm)}</strong></div>
    </div>
    <p className="muted">Acceleration times start at departure, not a standing-start 0–100 test. Unreached thresholds show —. Wheelspin uses positive driven-axle slip above 15% and sampled tick intervals.</p>
    <div className="race-results-table"><table aria-label="Tire performance summary"><thead><tr><th>Axle</th><th>Launch temp.</th><th>Last temp.</th><th>Wear increase</th></tr></thead><tbody>
      <tr><th scope="row">Front</th><td>{first.frontTempC.toFixed(1)} °C</td><td>{last.frontTempC.toFixed(1)} °C</td><td>{((last.frontWear-first.frontWear)*100).toFixed(3)} pp</td></tr>
      <tr><th scope="row">Rear</th><td>{first.rearTempC.toFixed(1)} °C</td><td>{last.rearTempC.toFixed(1)} °C</td><td>{((last.rearWear-first.rearWear)*100).toFixed(3)} pp</td></tr>
    </tbody></table></div>
    <details><summary>Observed shift events ({t.shifts.length})</summary>
      {t.omittedShifts>0&&<p>{t.omittedShifts} additional events omitted by storage limit.</p>}
      {t.shifts.length===0?<p>No gear changes recorded.</p>:<div className="race-results-table"><table aria-label="Race shift events"><thead><tr><th>ET</th><th>Gear change</th><th>RPM</th></tr></thead><tbody>{t.shifts.map((s,i)=><tr key={i}><td>{time(s.etMs)}</td><td>{gear(s.from)} → {gear(s.to)}</td><td>{Math.round(s.rpm)}</td></tr>)}</tbody></table></div>}
    </details>
    <TelemetryChart samples={t.samples} officialEt={et}/>
  </>;
}
export function RaceResults(){
  const state=useGameState(),runtime=useGameRuntime();
  const {race,raceTelemetry,aiMatch,postRace}=state;
  if(aiMatch?.phase==="running"||(race.phase==="finished"&&!arePostRaceResultsReady(postRace)))return null;
  if(race.phase!=="finished"&&race.phase!=="aborted"&&race.phase!=="invalid")return null;
  const result=race.phase==="finished"?race.finish:null;
  const timing="timing" in race?race.timing:null;
  return <section className="screen-panel race-results" aria-label="Race results">
    <h2>{race.phase==="finished"?"Race results":race.phase==="invalid"?"Invalid run":"Aborted run"}</h2>
    <p>{resolveTrack(race.trackId).name} · {resolveRaceDistance(race.distanceId).toFixed(3)} m</p>
    {race.phase!=="finished"&&<p>Reason: {race.reason}. No valid finish time.</p>}
    <div className="race-result-grid">
      <div><span>Reaction time</span><strong>{time(race.phase==="invalid"?race.reactionMs:race.timing.reactionMs)}</strong></div>
      <div><span>{result?"Elapsed time":"Partial elapsed time"}</span><strong><output aria-label="Result elapsed time">{time(timing?.elapsedMs??null)}</output></strong></div>
      {result&&<><div><span>Green to finish</span><strong>{time(result.totalMs)}</strong></div><div><span>Trap speed</span><strong>{speed(result.trapSpeedMps)}</strong></div><div><span>Finish crossing speed</span><strong>{speed(result.finishSpeedMps)}</strong></div></>}
    </div>
    {timing&&<div className="race-results-table"><table aria-label="Result checkpoint splits"><thead><tr><th>Checkpoint</th><th>ET</th><th>Crossing speed</th><th>Trap speed</th></tr></thead><tbody>{timing.splits.map(s=><tr key={s.id}><th scope="row">{checkpoints.find(c=>c.id===s.id)?.label??s.id}</th><td>{time(s.etMs)}</td><td>{speed(s.crossingSpeedMps)}</td><td>{speed(s.trapSpeedMps)}</td></tr>)}</tbody></table></div>}
    {raceTelemetry&&timing?<Performance telemetry={raceTelemetry} et={timing.elapsedMs}/>:<p>No race telemetry captured.</p>}
    {result&&<RacePayout state={state}/>}
    <button type="button" onClick={runtime.reset}>Prepare another run</button>
    <p className="muted">Full telemetry is session-only. Local profiles retain the time slip after a completed run.</p>
  </section>;
}

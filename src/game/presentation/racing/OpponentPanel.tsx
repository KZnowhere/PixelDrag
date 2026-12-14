"use client";
import {useState} from "react";
import {useGameRuntime,useGameState} from "../GameProvider";
import {canConfigureRaceDistance} from "../../application/runtime";
import {difficulties,type DifficultyLevel} from "../../domain/ai/difficulty";
import {archetypes,type ArchetypeId} from "../../domain/ai/archetypes";
import {raceDistanceProgress,resolveRaceDistance} from "../../domain/racing/distances";
import type {RaceState} from "../../domain/racing/session";
const time=(ms:number|null)=>ms===null?"—":(ms/1000).toFixed(3)+" s";
const metrics=(r:RaceState)=>({rt:"timing" in r?r.timing.reactionMs:r.phase==="invalid"?r.reactionMs:null,
  et:r.phase==="finished"?r.finish.etMs:null,total:r.phase==="finished"?r.finish.totalMs:null,
  trap:r.phase==="finished"?r.finish.trapSpeedMps:null});
export function OpponentPanel(){
  const state=useGameState(),runtime=useGameRuntime(),m=state.aiMatch;
  const [difficulty,setDifficulty]=useState<DifficultyLevel>(3),[archetype,setArchetype]=useState<ArchetypeId|"any">("any");
  const [seed,setSeed]=useState("42"),[error,setError]=useState("");
  const locked=!canConfigureRaceDistance(state);
  const apply=()=>{
    try{if(!seed.trim())throw new Error("Enter a seed");runtime.configureOpponent({difficulty,archetype:archetype==="any"?undefined:archetype,seed:Number(seed)});setError("");}
    catch(e){setError(e instanceof Error?e.message:"Invalid opponent");}
  };
  const length=resolveRaceDistance(state.raceDistanceId);
  const progress=(r:RaceState,v:typeof state.vehicle)=>"start" in r?raceDistanceProgress(state.raceDistanceId,r.start,v):0;
  const player=progress(state.race,state.vehicle),opponent=m?progress(m.race,m.launch.participant.vehicle):0;
  const lane=(name:string,value:number,color:string,y:number)=><g><rect x="10" y={y+17} width="300" height="2" fill="#777"/><rect x="310" y={y-5} width="2" height="24" fill="currentColor"/>
    <g transform={"translate("+(10+value/length*276)+" "+y+")"}><rect x="0" y="4" width="24" height="9" rx="2" fill={color}/><rect x="6" y="0" width="12" height="6" fill={color}/><circle cx="5" cy="14" r="3" fill="#202020"/><circle cx="19" cy="14" r="3" fill="#202020"/></g><text x="12" y={y-4} fontSize="9" fill="currentColor">{name}</text></g>;
  return <section className="screen-panel" aria-label="AI opponent">
    <h2>AI opponent</h2>
    <label>Difficulty <select aria-label="Opponent difficulty" disabled={locked} value={difficulty} onChange={e=>setDifficulty(Number(e.target.value) as DifficultyLevel)}>{difficulties.map(d=><option key={d.level} value={d.level}>{d.name}</option>)}</select></label>
    <label>Archetype <select aria-label="Opponent archetype" disabled={locked} value={archetype} onChange={e=>setArchetype(e.target.value as ArchetypeId|"any")}><option value="any">Any eligible vehicle</option>{archetypes.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
    <label>Seed <input aria-label="Opponent seed" value={seed} disabled={locked} inputMode="numeric" onChange={e=>setSeed(e.target.value)}/></label>
    <div className="save-actions"><button disabled={locked} onClick={apply}>Select AI opponent</button><button disabled={locked||!m} onClick={()=>{runtime.configureOpponent(null);setError("");}}>Solo race</button></div>
    {error&&<p role="alert">{error}</p>}
    <p className="muted">Choose track and distance first. Changing either or resetting clears the selected opponent. Select Race handoff preview, stage both cars and start the shared tree when ready.</p>
    {m&&<>
      <p>{m.definition.vehicleName} · {difficulties[m.selection.difficulty-1].name} · <output aria-label="AI match phase">{m.phase}</output></p>
      <p>Opponent preparation: <output aria-label="AI preparation phase">{m.launch.phase}</output> · <output aria-label="AI readiness">{m.ready?"ready":"not ready"}</output>{m.launch.reason&&" · "+m.launch.reason}</p>
      <p>Opponent speed {(m.launch.participant.vehicle.speedMps*3.6).toFixed(1)} km/h · <output aria-label="AI race phase">{m.race.phase}</output> · Runoff <output aria-label="AI runoff phase">{m.postRace.phase}</output>{m.postRace.phase==="complete"&&" · "+m.postRace.completionReason}</p>
      <svg viewBox="0 0 330 100" width="100%" style={{maxWidth:720}} role="img" aria-label="Two lane race progress">{lane("PLAYER",player,"#86a7c7",20)}{lane("AI",opponent,"#d6a064",65)}</svg>
      <p>Player {player.toFixed(2)} m · AI {opponent.toFixed(2)} m · Gap {(player-opponent).toFixed(2)} m</p>
      {m.outcome&&<><h3>Match result: <output aria-label="AI match result">{m.outcome}</output></h3>
        <div className="race-results-table"><table aria-label="Comparative race results"><thead><tr><th>Lane</th><th>Status</th><th>RT</th><th>ET</th><th>Total</th><th>Trap</th></tr></thead><tbody>{[["Player",state.race],["Opponent",m.race]].map(([name,r])=>{const race=r as RaceState,x=metrics(race);return <tr key={String(name)}><th scope="row">{String(name)}</th><td>{race.phase}</td><td>{time(x.rt)}</td><td>{time(x.et)}</td><td>{time(x.total)}</td><td>{x.trap===null?"—":(x.trap*3.6).toFixed(2)+" km/h"}</td></tr>;})}</tbody></table></div>
        <p className="muted">First valid finish from common green wins; both DNF or interruption before the verdict = no contest. The verdict stays fixed during runoff. Competitive profile rewards use the Claim reward control.</p></>}
    </>}
  </section>;
}

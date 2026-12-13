"use client";
import { useGameRuntime,useGameState } from "../GameProvider";
import { canReady, stagingPosition, STAGE_END_M, STAGE_M, PRE_STAGE_M } from "../../domain/burnout/staging";
import type { LaunchPurpose } from "../../domain/burnout/raceHandoff";
import { treeLights, type TreeMode } from "../../domain/burnout/tree";

export interface TreeSelection {
  mode: TreeMode;
  purpose: LaunchPurpose;
  setMode: (mode: TreeMode)=>void;
  setPurpose: (purpose: LaunchPurpose)=>void;
}

export function ChristmasTree({mode,purpose,setMode,setPurpose}:TreeSelection){
  const runtime=useGameRuntime(),state=useGameState();
  const {tree,staging,vehicle,powertrain,raceHandoff}=state;
  const lights=treeLights(tree);
  const offset=stagingPosition(staging,vehicle.distanceM);
  const positioning=["approach","pre-stage","staged","ready"].includes(staging.phase);
  const startAllowed=state.status==="running"&&tree.phase==="idle"&&staging.phase==="ready"&&canReady(staging,vehicle,powertrain)&&offset<STAGE_END_M&&!(purpose==="race"&&state.aiMatch&&!state.aiMatch.ready);
  const lamp=(name:string,on:boolean,color:string)=><span key={name} className="tree-lamp" data-lit={on} style={{background:on?color:"#343840"}} aria-label={name+": "+(on?"on":"off")}>{name}</span>;
  return <section className="screen-panel" aria-label="Christmas tree timing">
    <h2>Christmas tree timing</h2>
    <label>Tree mode <select aria-label="Tree mode" value={tree.phase==="idle"?mode:tree.mode} disabled={tree.phase!=="idle"} onChange={e=>setMode(e.target.value==="pro"?"pro":"sportsman")}>
      <option value="sportsman">Sportsman Tree</option><option value="pro">Pro Tree</option>
    </select></label>
    <label>Launch purpose <select aria-label="Launch purpose" value={tree.phase==="idle"?purpose:raceHandoff.phase==="idle"?"practice":"race"} disabled={tree.phase!=="idle"} onChange={e=>setPurpose(e.target.value==="race"?"race":"practice")}>
      <option value="practice">Timed practice (3 seconds)</option><option value="race">Race handoff preview</option>
    </select></label>
    <div className="christmas-tree" role="group" aria-label="Starting lights">
      {lamp("Pre-stage",positioning&&offset>=PRE_STAGE_M&&offset<=STAGE_END_M,"#f8db75")}
      {lamp("Stage",positioning&&offset>=STAGE_M&&offset<=STAGE_END_M,"#f8db75")}
      {lights.amber.map((on,i)=>lamp("Amber "+(i+1),on,"#ffbf32"))}
      {lamp("Green",lights.green,"#46ce80")}
      {lamp("Red",lights.red,"#ff6464")}
    </div>
    <p>Tree: <output aria-label="Tree phase">{tree.phase}</output> · Tick <output aria-label="Tree ticks">{tree.elapsedTicks}</output>{tree.reason&&" ("+tree.reason+")"}</p>
    <p>Reaction time: <output aria-label="Reaction time">{tree.reactionMs===null?"—":(tree.reactionMs/1000).toFixed(3)+" s"}</output></p>
    <button type="button" disabled={!startAllowed} onPointerDown={e=>e.preventDefault()} onClick={()=>runtime.startTree(mode,purpose)}>Start tree</button>
    <p className="muted">Stage and select Ready, then start the tree. Drive through the stage beam using the existing pedals after green. Crossing before green produces a red light. Reaction time is measured from simulated green to physical forward departure, not the button press. Choose timed practice or race handoff preview before starting the tree. Drag races record ET and checkpoints at the selected distance; no rewards yet.</p>
  </section>;
}

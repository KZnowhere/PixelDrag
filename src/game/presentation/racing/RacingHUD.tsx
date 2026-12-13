"use client";
import { useSyncExternalStore } from "react";
import { useGameRuntime,useGameState } from "../GameProvider";
import { racingHud } from "./hudModel";
import { checkpoints } from "../../domain/racing/timing";

const time=(ms:number|null)=>ms===null?"—":(ms/1000).toFixed(3)+" s";
export function RacingHUD(){
  const runtime=useGameRuntime(),state=useGameState();
  const {held}=useSyncExternalStore(runtime.input.subscribe,runtime.input.getSnapshot,runtime.input.getSnapshot);
  const hud=racingHud(state,held);
  const lamp=(label:string,on:boolean,color:string)=><span key={label} className="hud-lamp" data-lit={on} data-color={color} aria-label={"HUD "+label+": "+(on?"on":"off")}>{label}</span>;
  const latest=hud.latestSplit;
  return <section className="screen-panel racing-hud" aria-label="Racing HUD">
    <h2>Racing HUD</h2>
    <p className="hud-context">{hud.trackName} · {hud.distanceM.toFixed(3)} m · <output aria-label="HUD race state">{hud.phase}</output></p>
    <div className="hud-lights" role="group" aria-label="HUD starting lights">
      {lamp("Pre-stage",hud.preStage,"amber")}{lamp("Stage",hud.staged,"amber")}
      {hud.lights.amber.map((on,i)=>lamp("A"+(i+1),on,"amber"))}
      {lamp("Green",hud.lights.green,"green")}{lamp("Red",hud.lights.red,"red")}
    </div>
    <div className="hud-main">
      <div className="hud-cell"><span>Speed (km/h)</span><output aria-label="HUD speed">{hud.speedKmh.toFixed(1)}</output></div>
      <div className="hud-cell hud-rpm"><span>RPM · Redline {hud.redlineRpm}</span><output aria-label="HUD RPM">{Math.round(hud.rpm)}</output>
        <meter aria-label="HUD tachometer" min={0} max={hud.limiterRpm} low={hud.redlineRpm*.75} high={hud.redlineRpm} optimum={hud.redlineRpm*.8} value={Math.min(hud.limiterRpm,Math.max(0,hud.rpm))}/>
        <span aria-label="HUD shift indicator" data-warning={hud.shiftWarning}>{hud.shifting?"Shifting":hud.missedShift?"Missed shift":hud.shiftWarning?"SHIFT UP":"—"}</span></div>
      <div className="hud-cell"><span>Gear</span><output aria-label="HUD gear">{hud.gear}</output></div>
      <div className="hud-cell"><span>Boost (kPa)</span><output aria-label="HUD boost">{hud.boostKpa.toFixed(1)}</output></div>
      <div className="hud-cell"><span>RT</span><output aria-label="HUD RT">{time(hud.rtMs)}</output></div>
      <div className="hud-cell"><span>ET</span><output aria-label="HUD ET">{time(hud.etMs)}</output></div>
    </div>
    <label>Race progress <progress aria-label="HUD race progress" max={hud.distanceM} value={hud.progressM}/></label>
    <p className="hud-context"><output aria-label="HUD distance">{hud.progressM.toFixed(2)}</output> / {hud.distanceM.toFixed(3)} m · Remaining <output aria-label="HUD remaining">{hud.remainingM.toFixed(2)}</output> m</p>
    <p className="hud-context">Latest split: <output aria-label="HUD latest split">{latest?(checkpoints.find(c=>c.id===latest.id)?.label??latest.id)+" · "+time(latest.etMs):"—"}</output></p>
    <div className="hud-pedals">
      {(["throttle","brake","clutch"] as const).map(pedal=><div key={pedal}><span>{pedal}</span><meter aria-label={"HUD "+pedal+" command"} min={0} max={1} value={hud.pedals[pedal]}/><output aria-label={"HUD "+pedal+" percent"}>{hud.pedals[pedal]*100}%</output></div>)}
    </div>
    <p className="hud-context">Engine throttle {(hud.actualThrottle*100).toFixed(0)}% · Two-step {hud.twoStep?"active":"off"} · <output aria-label="HUD wheelspin">{hud.wheelspin?"Wheelspin":"No forward wheelspin detected"}</output></p>
    <div className="hud-tires">
      {(["front","rear"] as const).map(axle=><div key={axle}><strong>{axle}</strong><span>{hud[axle].temperatureC.toFixed(1)} °C · Wear {(hud[axle].wear*100).toFixed(3)}% · Slip {(hud[axle].slip*100).toFixed(1)}%</span></div>)}
    </div>
    <p className="muted hud-context">Pedals show current input commands; clutch 100% means pedal depressed. Shift light and wheelspin are diagnostic estimates. {state.aiMatch?"AI opponent selected":"Solo run"} · Nitrous not installed.</p>
  </section>;
}

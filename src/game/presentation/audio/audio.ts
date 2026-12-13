import type {GameRuntime,GameState} from "../../application/runtime";
import {treeLights} from "../../domain/burnout/tree";
import {effectiveVolume} from "../../application/settings";
import {smokeAt} from "../art/motion";

export function motorTone(rpm:number,cylinders:number,throttle:number){
 return {frequency:Math.max(20,rpm*cylinders/120),gain:.028+.048*throttle};
}
/** Original synthesized voices. Oscillators and gains live only for the active provider. */
export function soundBank(ctx:AudioContext,runtime:GameRuntime){
 const bus=ctx.createGain(),music=ctx.createGain();
 bus.connect(ctx.destination);music.connect(ctx.destination);
 const tone=(hz:number,duration=.075,delay=0,type:OscillatorType="square",output=bus,volume=.04)=>{
  const source=ctx.createOscillator(),envelope=ctx.createGain(),t=ctx.currentTime+delay;
  source.type=type;source.frequency.value=hz;
  source.connect(envelope);envelope.connect(output);
  envelope.gain.setValueAtTime(0,t);envelope.gain.linearRampToValueAtTime(volume,t+.006);
  envelope.gain.exponentialRampToValueAtTime(.0001,t+duration);
  source.start(t);source.stop(t+duration+.01);
  source.onended=()=>{source.disconnect();envelope.disconnect();};
 };
 const chord=(notes:number[],volume=.045)=>notes.forEach((n,i)=>tone(n,.25,.1*i,"triangle",bus,volume));
 const voice=(type:OscillatorType)=>{
  const oscillator=ctx.createOscillator(),gain=ctx.createGain();
  oscillator.type=type;gain.gain.value=0;
  oscillator.connect(gain);gain.connect(bus);oscillator.start();
  return (hz:number,level:number)=>{
   oscillator.frequency.setTargetAtTime(hz,ctx.currentTime,.025);
   gain.gain.setTargetAtTime(level,ctx.currentTime,.02);
  };
 };
 const base=voice("triangle"),firing=voice("sawtooth"),turbo=voice("sine"),rubber=voice("triangle");
 const update=(s:GameState,prev?:GameState)=>{
  if(ctx.state==="closed")return;
  bus.gain.setTargetAtTime(effectiveVolume(s.settings,"effects"),ctx.currentTime,.012);
  music.gain.setTargetAtTime(effectiveVolume(s.settings,"music"),ctx.currentTime,.012);
  const running=s.status==="running"&&!document.hidden;
  const motor=s.powertrain.engine,engine=runtime.getSetup().powertrain.engine;
  const {frequency,gain}=motorTone(motor.rpm,engine.cylinders,motor.throttle);
  const limit=motor.rpm>=runtime.getSetup().ecu.revLimitRpm-90;
  const amplitude=running?gain*(limit&&s.tick%6<3?.1:1):0;
  base(frequency/2,amplitude*1.25);firing(frequency,amplitude*(engine.fuel==="diesel"?.85:.55));
  const boost=motor.boostPa/Math.max(1,engine.maxBoostPa);
  turbo(550+1200*boost,amplitude*boost*.17);
  rubber(640+Math.sin(s.tick*.2)*80,smokeAt(s.vehicle.rear)||smokeAt(s.vehicle.front)?amplitude*.48:0);
  if(!prev)return;
  if(running&&prev.status!=="running")chord([60,100]);
  if(s.powertrain.gearbox.gear!==prev.powertrain.gearbox.gear)tone(87,.12);
  if(prev.powertrain.engine.throttle>.28&&motor.throttle<=.28&&boost>.15)chord([1100,880,420],.025);
  if(s.tree!==prev.tree){
   const lights=treeLights(s.tree),was=treeLights(prev.tree);
   if(lights.green&&!was.green)tone(980,.32);
   else if(lights.red&&!was.red)tone(95,.34);
   else if(lights.amber.some((a,i)=>a&&!was.amber[i]))tone(495,.15);
  }
  if(s.race.phase==="finished"&&prev.race.phase!=="finished")chord([440,660,880]);
  if(s.aiMatch?.phase==="complete"&&prev.aiMatch?.phase!=="complete")chord(s.aiMatch.outcome==="player"?[523,659,784,1047]:[392,349,261]);
  if(s.player?.id===prev.player?.id&&s.player?.credits!==prev.player?.credits)chord([840,1150]);
  else if(s.player?.progression?.vehicles!==prev.player?.progression?.vehicles&&s.status==="paused")chord([220,440]);
 };
 update(runtime.getSnapshot());
 const off=runtime.on("stateChanged",({previous,current})=>update(current,previous));
 return {off,select:()=>tone(500,.07,0,"triangle"),confirm:()=>tone(740,.1),
  menu:()=>[110,165,220,247,330,294,220,165].forEach((hz,i)=>tone(hz,.46,.18*i,"triangle",music,.057))};
}

import type { EngineDefinition, TransmissionDefinition } from "../../domain/vehicles/definitions";
import type { PowertrainState } from "../../domain/powertrain/assembly";
import { ratioInGear, type GearboxState } from "../../domain/powertrain/transmission";
import { performancePartIds } from "../../domain/parts/mechanical";

const clamp=(n:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,Number.isFinite(n)?n:lo));
export type ExhaustProfile = "factory" | "header";
/** Select only actual functional hardware, never body, tip or visual routing. */
export const exhaustProfile=(ids:readonly string[]=[]):ExhaustProfile=>performancePartIds(ids).includes("header")?"header":"factory";
type ExhaustEngine=Pick<EngineDefinition,"cylinders"|"fuel"|"redlineRpm">;
type Motor=Pick<PowertrainState["engine"],"rpm"|"throttle"|"torqueNm"|"boostPa">;
export function planExhaustMix(engine:ExhaustEngine,motor:Motor,profile:ExhaustProfile,amplitude:number,coverage:number){
  const hz=clamp(motor.rpm*engine.cylinders/120,20,400);
  const load=.65*clamp(motor.torqueNm/450)+.35*clamp(motor.throttle);
  const open=profile==="header", diesel=engine.fuel==="diesel";
  // Existing recorded combustion includes some exhaust. Attenuate the procedural layer,
  // but retain a small hardware-specific coloration rather than replacing that recording.
  const residual=1-clamp(coverage)*(open?.55:.82);
  const energy=clamp(amplitude,0,.25)*residual*(.25+.75*load);
  return {fundamentalHz:hz, harmonicHz:hz*2, cutoffHz:(open?950:420)+(open?1650:780)*load,
    fundamentalGain:energy*(open?.78:.55)*(diesel?1:.75),harmonicGain:energy*(open?.38:.13)};
}
type ShaftInput={wheelOmega:number;clutch:number;level:number};
const transmissionProfiles={
  manual:{order:12,gain:.025,converter:0,shiftHz:165,shiftGain:.028},
  automatic:{order:8,gain:.014,converter:.018,shiftHz:100,shiftGain:.012},
  "dual-clutch":{order:11,gain:.020,converter:0,shiftHz:210,shiftGain:.022},
  sequential:{order:18,gain:.035,converter:0,shiftHz:250,shiftGain:.036},
  "drag-automatic":{order:16,gain:.037,converter:.032,shiftHz:135,shiftGain:.035},
} as const;
export function planTransmissionMix(box:TransmissionDefinition,power:PowertrainState,input:ShaftInput){
  const p=transmissionProfiles[box.kind],gear=power.gearbox.gear;
  const silent={whineHz:80,whineGain:0,converterHz:65,converterGain:0};
  if(!p||!Number.isInteger(gear)||gear===0||gear< -1||gear>box.forwardRatios.length||power.gearbox.shiftRemainingS>0)return silent;
  const ratio=Math.abs(ratioInGear(box,gear));
  const shaftRpm=clamp(Math.abs(input.wheelOmega)*30/Math.PI*ratio,0,15000);
  const coupled=1-clamp(input.clutch);
  const load=clamp(Math.abs(power.frontNm+power.rearNm)/Math.max(1,box.capacityNm*ratio));
  const speed=clamp(shaftRpm/4000), level=clamp(input.level);
  const slip=clamp(Math.abs(power.engine.rpm-shaftRpm)/Math.max(1,power.engine.rpm));
  return {whineHz:clamp(shaftRpm/60*p.order,80,4200),
    whineGain:p.gain*Math.sqrt(speed)*(.2+.8*load)*coupled*level,
    converterHz:clamp(power.engine.rpm/60*3,40,700),
    converterGain:p.converter*slip*Math.sqrt(load)*coupled*level};
}
export function shiftAudioEvent(box:TransmissionDefinition,previous:GearboxState|undefined,current:GearboxState,level:number){
  const p=transmissionProfiles[box.kind];
  if(!p||!previous||level<=0)return null;
  if(current.missed&&!previous.missed)return {hz:95,gain:.019*clamp(level),duration:.085,kind:"missed" as const};
  if(current.gear===previous.gear)return null;
  return {hz:p.shiftHz*(current.gear===0?.75:current.gear<previous.gear?.85:1),gain:p.shiftGain*clamp(level),
    duration:clamp(box.shiftTimeS,.065,.32),kind:"shift" as const};
}

/** Bounded, local procedural graph; no additional sample downloads or changes to physics. */
export function createDrivetrainAudio(ctx:AudioContext,exhaustBus:AudioNode,transmissionBus:AudioNode){
  let graph:ReturnType<typeof makeGraph>|undefined,previous:GearboxState|undefined,key="",disposed=false;
  function makeGraph(){
    const nodes:AudioNode[]=[],sources:OscillatorNode[]=[];
    const filter=ctx.createBiquadFilter();filter.type="lowpass";filter.Q.value=.65;filter.frequency.value=420;filter.connect(exhaustBus);nodes.push(filter);
    function voice(type:OscillatorType,bus:AudioNode){
      const oscillator=ctx.createOscillator(),gain=ctx.createGain();
      oscillator.type=type;gain.gain.value=0;oscillator.connect(gain);gain.connect(bus);
      nodes.push(oscillator,gain);sources.push(oscillator);
      return {oscillator,gain};
    }
    const fundamental=voice("triangle",filter),harmonic=voice("sawtooth",filter),whine=voice("sine",transmissionBus),
      converter=voice("triangle",transmissionBus),shift=voice("triangle",transmissionBus);
    const stop=()=>{for(const s of sources){try{s.stop();}catch{/* stopped or not started */}}for(const n of nodes)n.disconnect();};
    try{for(const s of sources)s.start();}catch(e){stop();throw e;}
    return {fundamental,harmonic,whine,converter,shift,filter,stop};
  }
  const reset=()=>{graph?.stop();graph=undefined;previous=undefined;key="";};
  function update(engine:ExhaustEngine,box:TransmissionDefinition,power:PowertrainState,input:ShaftInput,
    profile:ExhaustProfile,amplitude:number,coverage:number,running:boolean,identity:string){
    if(disposed||!running||ctx.state!=="running"){reset();return;}
    const nextKey=identity+":"+box.id+":"+profile;
    if(nextKey!==key){reset();key=nextKey;}
    const ex=planExhaustMix(engine,power.engine,profile,amplitude,coverage);
    const tr=planTransmissionMix(box,power,input);
    const event=shiftAudioEvent(box,previous,power.gearbox,input.level);
    previous={...power.gearbox};
    if(!graph&&(ex.fundamentalGain>0||tr.whineGain>0||tr.converterGain>0||event))graph=makeGraph();
    if(!graph)return;
    const t=ctx.currentTime;
    const set=(v:ReturnType<typeof makeGraph>["whine"],hz:number,gain:number)=>{
      v.oscillator.frequency.setTargetAtTime(hz,t,.035);v.gain.gain.setTargetAtTime(gain,t,.035);
    };
    set(graph.fundamental,ex.fundamentalHz,ex.fundamentalGain);
    set(graph.harmonic,ex.harmonicHz,ex.harmonicGain);
    graph.filter.frequency.setTargetAtTime(ex.cutoffHz,t,.045);
    set(graph.whine,tr.whineHz,tr.whineGain);set(graph.converter,tr.converterHz,tr.converterGain);
    if(event){
      const g=graph.shift.gain.gain;
      graph.shift.oscillator.frequency.setValueAtTime(event.hz,t);
      g.cancelScheduledValues(t);g.setValueAtTime(0,t);
      g.linearRampToValueAtTime(event.gain,t+.008);g.linearRampToValueAtTime(0,t+event.duration);
    }
  }
  return {update,reset,dispose:()=>{if(disposed)return;disposed=true;reset();}};
}

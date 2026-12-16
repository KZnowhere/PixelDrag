import type { EngineDefinition } from "../../domain/vehicles/definitions";
import type { EngineState } from "../../domain/powertrain/engine";

type Induction = EngineDefinition["induction"];
type Hardware = Pick<EngineDefinition,"id"|"induction"|"maxBoostPa"|"redlineRpm"|"displacementM3"|"volumetricEfficiency">;
type Telemetry = Pick<EngineState,"rpm"|"boostPa"|"throttle">;
interface Profile { base: number; sweep: number; gain: number; air: number; second: number; ratio: number; }
const profiles: Readonly<Record<Exclude<Induction,"naturally-aspirated">,Profile>> = {
  "variable-geometry-turbo": {base:680,sweep:1300,gain:.022,air:.014,second:0,ratio:1},
  "quick-vane-turbo": {base:760,sweep:1650,gain:.033,air:.022,second:0,ratio:1},
  turbocharged: {base:480,sweep:1900,gain:.044,air:.029,second:0,ratio:1},
  "compound-turbo": {base:520,sweep:1800,gain:.037,air:.035,second:.024,ratio:1.62},
  "twin-turbo": {base:630,sweep:1550,gain:.030,air:.023,second:.016,ratio:1.12},
  "sequential-turbo": {base:650,sweep:1500,gain:.030,air:.022,second:.017,ratio:1.42},
  supercharged: {base:380,sweep:1200,gain:.026,air:.010,second:0,ratio:1},
};
const clamp=(n:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,Number.isFinite(n)?n:lo));
export interface TurboMix { primaryHz:number; primaryGain:number; secondaryHz:number; secondaryGain:number; noiseHz:number; noiseGain:number; release:number; airflowM3S:number; boostRatio:number; }
const silent = ():TurboMix=>({primaryHz:500,primaryGain:0,secondaryHz:800,secondaryGain:0,noiseHz:1200,noiseGain:0,release:0,airflowM3S:0,boostRatio:0});
/** Presentation only. Boost is simulated gauge pressure, airflow is a charge-volume proxy,
 * not a sensor or a compressor map. Frequencies are acoustic design targets, not shaft RPM. */
export function planTurboMix(engine:Hardware, motor:Telemetry, level:number, previous?:Telemetry):TurboMix {
  if (engine.induction==="naturally-aspirated" || !Number.isFinite(engine.maxBoostPa)||engine.maxBoostPa<=0 ||
      !Number.isFinite(motor.rpm)||motor.rpm<=0 || !Number.isFinite(level)||level<=0 ||
      !Number.isFinite(motor.boostPa)||motor.boostPa<=0) return silent();
  const profile=profiles[engine.induction];
  if(!profile)return silent();
  const pressure=clamp(motor.boostPa,0,engine.maxBoostPa);
  const boostRatio=pressure/engine.maxBoostPa;
  const rpm=clamp(motor.rpm,0,12000), throttle=clamp(motor.throttle);
  // Four-stroke inducted volume × VE × approximate absolute pressure ratio.
  const airflowM3S=clamp(engine.displacementM3,0,.02)*rpm/120*clamp(engine.volumetricEfficiency,0,2)*(1+pressure/101325);
  const flow=clamp(airflowM3S/.32), rpmFraction=clamp(rpm/Math.max(1,engine.redlineRpm),0,1.3);
  const spool=Math.sqrt(boostRatio);
  const absolute=clamp(pressure/500000);
  const strength=spool*(.25+.75*Math.sqrt(flow))*(.55+.45*throttle)*(.65+.35*Math.sqrt(absolute))*clamp(level);
  const primaryHz=clamp(profile.base+profile.sweep*(.74*spool+.26*rpmFraction),300,4000);
  const secondaryWeight=engine.induction==="sequential-turbo"?clamp((boostRatio-.35)/.45):spool;
  // Pressure decay shapes a soft air tail only. No BOV/surge event exists in the physics.
  const release=engine.induction==="supercharged"||!previous?0:
    clamp((previous.boostPa-pressure)/Math.max(1000,engine.maxBoostPa*.025))*clamp((.4-throttle)/.4)*spool;
  const primaryGain=profile.gain*strength;
  const secondaryGain=profile.second*strength*secondaryWeight;
  const noiseGain=profile.air*strength*(.55+.45*flow)+.014*release*clamp(level);
  return {primaryHz,primaryGain,secondaryHz:clamp(primaryHz*profile.ratio,300,5500),secondaryGain,
    noiseHz:clamp(1000+2800*spool+600*flow-700*release,500,4800),
    noiseGain,release,airflowM3S,boostRatio};
}

/** Original deterministic noise, two tonal stages and a band-pass air layer.
 * A single graph exists only during active forced-induction playback. */
export function createTurboAudio(ctx:AudioContext, output:AudioNode) {
  let graph: ReturnType<typeof makeGraph>|undefined, previous:Telemetry|undefined, hardwareKey="", disposed=false;
  function makeGraph(){
    const first=ctx.createOscillator(), second=ctx.createOscillator(), noise=ctx.createBufferSource();
    const firstGain=ctx.createGain(), secondGain=ctx.createGain(), airGain=ctx.createGain(), band=ctx.createBiquadFilter();
    first.type="sine"; second.type="sine"; band.type="bandpass"; band.Q.value=.85;
    first.frequency.value=500;second.frequency.value=800;band.frequency.value=1200;
    const buffer=ctx.createBuffer(1,Math.max(1,Math.round(ctx.sampleRate)),ctx.sampleRate), data=buffer.getChannelData(0);
    let seed=0x5eeda004;
    for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=(seed/4294967296*2-1)*.65;}
    // Overlap-free edge taper prevents a loop discontinuity; one second of seeded noise.
    const edge=Math.min(64,Math.floor(data.length/2));
    for(let i=0;i<edge;i++){const w=i/Math.max(1,edge);data[i]*=w;data[data.length-1-i]*=w;}
    noise.buffer=buffer;noise.loop=true;
    firstGain.gain.value=secondGain.gain.value=airGain.gain.value=0;
    first.connect(firstGain);second.connect(secondGain);noise.connect(band);band.connect(airGain);
    firstGain.connect(output);secondGain.connect(output);airGain.connect(output);
    const sources=[first,second,noise],nodes=[first,second,noise,firstGain,secondGain,airGain,band];
    const stop=()=>{for(const source of sources){try{source.stop();}catch{/* not started/already stopped */}}for(const n of nodes)n.disconnect();};
    try{for(const source of sources)source.start();}catch(error){stop();throw error;}
    return {first,second,firstGain,secondGain,airGain,band,stop};
  }
  const reset=()=>{graph?.stop();graph=undefined;previous=undefined;hardwareKey="";};
  function update(engine:Hardware,motor:Telemetry,level:number,running:boolean){
    if(disposed||!running||ctx.state!=="running"){reset();return silent();}
    const key=engine.id+":"+engine.induction+":"+engine.maxBoostPa;
    if(key!==hardwareKey){reset();hardwareKey=key;}
    const target=planTurboMix(engine,motor,level,previous);
    previous={rpm:motor.rpm,boostPa:motor.boostPa,throttle:motor.throttle};
    if(!graph&&(target.primaryGain>0||target.noiseGain>0))graph=makeGraph();
    if(graph){
      const t=ctx.currentTime;
      graph.first.frequency.setTargetAtTime(target.primaryHz,t,.045);
      graph.second.frequency.setTargetAtTime(target.secondaryHz,t,.055);
      graph.band.frequency.setTargetAtTime(target.noiseHz,t,.035);
      graph.firstGain.gain.setTargetAtTime(target.primaryGain,t,.035);
      graph.secondGain.gain.setTargetAtTime(target.secondaryGain,t,.045);
      graph.airGain.gain.setTargetAtTime(target.noiseGain,t,.045);
    }
    return target;
  }
  return {update,reset,dispose:()=>{if(disposed)return;disposed=true;reset();}};
}

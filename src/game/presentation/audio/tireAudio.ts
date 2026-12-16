import { axleLoads } from "../../domain/physics/loads";
import { radiusM, type AxleState, type Tire } from "../../domain/physics/tire";
import type { PhysicsSetup, PhysicsState } from "../../domain/physics/vehicle";

const clamp=(n:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,Number.isFinite(n)?n:lo));
const texture:Record<Tire["compound"],{gain:number;hz:number}>={
 street:{gain:1,hz:1},performance:{gain:.96,hz:1.05},sport:{gain:.92,hz:1.08},
 "semi-slick":{gain:.86,hz:.95},radial:{gain:.78,hz:.85},slick:{gain:.72,hz:.8}
};
export interface AxleSound {gain:number;hz:number;slipSpeedMps:number;mode:"quiet"|"spin"|"slide";}
const quiet=():AxleSound=>({gain:0,hz:1000,slipSpeedMps:0,mode:"quiet"});
/** Presentation only: slip work and wheel/road relative speed, not smoke or throttle.
 * Both driven and undriven axles may make braking/locking noise. */
export function planAxleSound(axle:AxleState,tire:Tire,speedMps:number,loadN:number,level:number):AxleSound{
 if(![axle.omega,axle.slip,speedMps,loadN,level].every(Number.isFinite)||loadN<=0||level<=0)return quiet();
 const tread=axle.omega*radiusM(tire), delta=Math.abs(tread-speedMps), slip=clamp(Math.abs(axle.slip));
 const contact=clamp(loadN/8000,0,1.25);
 const intensity=clamp((slip-.055)/.55)*Math.sqrt(clamp((delta-.35)/12));
 if(intensity<=0)return quiet();
 const work=axle.slipPowerW===undefined?clamp(delta*loadN*.5/60000):clamp(axle.slipPowerW/60000);
 // Gate airborne/no-contact and explicitly zero slip work; legacy undefined telemetry uses proxy.
 if(work<=0)return quiet();
 const compound=texture[tire.compound];
 const mode=Math.abs(tread)>Math.abs(speedMps)+.35?"spin":"slide";
 const gain=.075*intensity*Math.sqrt(contact)*(.25+.75*Math.sqrt(work))*compound.gain*clamp(level);
 const hz=clamp((700+1300*intensity+450*clamp(delta/25))*compound.hz*(mode==="slide"?.78:1),500,3000);
 return {gain,hz,slipSpeedMps:delta,mode};
}
type TireInput={brake:number;running:boolean;motionComplete:boolean};
export function planTireMix(setup:PhysicsSetup,vehicle:PhysicsState,input:TireInput){
 const silent={front:quiet(),rear:quiet(),roadGain:0,roadHz:180,brakeGain:0,brakeHz:450};
 if(!input.running||input.motionComplete||!Number.isFinite(vehicle.speedMps)||!Number.isFinite(vehicle.accelerationMps2))return silent;
 const car=setup.powertrain;
 const {frontN,rearN}=axleLoads(car.massKg,car.frontMassFraction,car.chassis.wheelbaseM,car.chassis.centerOfGravityHeightM,vehicle.accelerationMps2);
 const front=planAxleSound(vehicle.front,setup.frontTire,vehicle.speedMps,frontN,1);
 const rear=planAxleSound(vehicle.rear,setup.rearTire,vehicle.speedMps,rearN,1);
 // Equal acoustic headroom with one or two slipping axles.
 const sum=front.gain+rear.gain, scale=sum>.10?.10/sum:1;
 const speed=Math.abs(vehicle.speedMps), rolling=clamp((speed-.4)/65), brake=clamp(input.brake);
 return {front:{...front,gain:front.gain*scale},rear:{...rear,gain:rear.gain*scale},
   roadGain:.025*Math.sqrt(rolling),roadHz:180+720*rolling,
   brakeGain:.012*brake*Math.sqrt(clamp((speed-.6)/30)),brakeHz:450+650*clamp(speed/45)};
}
export function createTireAudio(ctx:AudioContext,tires:AudioNode,road:AudioNode,brake:AudioNode){
 let graph:ReturnType<typeof makeGraph>|undefined,disposed=false;
 function makeGraph(){
  const source=ctx.createBufferSource(), buffer=ctx.createBuffer(2,Math.max(1,Math.round(ctx.sampleRate)),ctx.sampleRate);
  // Original independent seeded noise channels, mixed to mono per axle by channel splitter.
  for(let channel=0;channel<2;channel++){
   const data=buffer.getChannelData(channel);let seed=0x6a06a001+channel*117;
   for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=(seed/4294967296*2-1)*.85;}
   const edge=Math.min(96,Math.floor(data.length/2));
   for(let i=0;i<edge;i++){const w=i/Math.max(1,edge);data[i]*=w;data[data.length-1-i]*=w;}
  }
  source.buffer=buffer;source.loop=true;
  const split=ctx.createChannelSplitter(2);source.connect(split);
  const nodes:AudioNode[]=[source,split];
  function band(output:AudioNode,channel:number,q:number){
   const filter=ctx.createBiquadFilter(),gain=ctx.createGain();
   filter.type="bandpass";filter.Q.value=q;filter.frequency.value=1000;gain.gain.value=0;
   split.connect(filter,channel);filter.connect(gain);gain.connect(output);nodes.push(filter,gain);
   return {filter,gain};
  }
  const front=band(tires,0,3.5),rear=band(tires,1,3.5),roll=band(road,0,.7),braking=band(brake,1,1.1);
  const stop=()=>{try{source.stop();}catch{/* stopped or not started */}for(const n of nodes)n.disconnect();};
  try{source.start();}catch(e){stop();throw e;}
  return {front,rear,roll,braking,stop};
 }
 const reset=()=>{graph?.stop();graph=undefined;};
 function update(setup:PhysicsSetup,vehicle:PhysicsState,input:TireInput){
  if(disposed||!input.running||input.motionComplete||ctx.state!=="running"){reset();return;}
  const mix=planTireMix(setup,vehicle,input);
  if(!graph&&(mix.front.gain+mix.rear.gain+mix.roadGain+mix.brakeGain)>0)graph=makeGraph();
  if(!graph)return;
  const set=(v:ReturnType<typeof makeGraph>["front"],hz:number,gain:number)=>{
   v.filter.frequency.setTargetAtTime(hz,ctx.currentTime,.04);
   v.gain.gain.setTargetAtTime(gain,ctx.currentTime,.045);
  };
  set(graph.front,mix.front.hz,mix.front.gain);set(graph.rear,mix.rear.hz,mix.rear.gain);
  set(graph.roll,mix.roadHz,mix.roadGain);set(graph.braking,mix.brakeHz,mix.brakeGain);
 }
 return {update,reset,dispose:()=>{if(disposed)return;disposed=true;reset();}};
}

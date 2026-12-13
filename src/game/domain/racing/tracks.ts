import {dryStrip,type Road} from "../physics/resistance";

export const raceDistances=Object.freeze({"quarter":402.336,"half":804.672,"mile":1609.344});
export type DistanceId=keyof typeof raceDistances;
export const distanceLabels:Readonly<Record<DistanceId,string>>=Object.freeze({quarter:"Quarter mile",half:"Half mile",mile:"One mile"});
export interface TrackDefinition{
  readonly id:string;readonly name:string;readonly surface:string;readonly road:Road;
  readonly trackTemperatureC:number;readonly lanes:number;
  readonly rewardMultiplier:number;readonly unlockLevel:number;
}
const track=(id:string,name:string,surface:string,road:Road,trackTemperatureC:number,rewardMultiplier=1,unlockLevel=1):TrackDefinition=>
  Object.freeze({id,name,surface,road:Object.freeze({...road}),trackTemperatureC,lanes:2,rewardMultiplier,unlockLevel});
/** Fictional closed-course environments. Calibrations are gameplay fixtures. */
export const tracks=Object.freeze([
  track("professional","Professional Drag Strip","Prepared asphalt",dryStrip,25),
  track("street","Street-style Drag Strip","Unprepared asphalt",{...dryStrip,grip:.83,rollingCoefficient:.016},25),
  track("airport","Airport Runway","Concrete",{...dryStrip,grip:.91,rollingCoefficient:.014,airDensityKgM3:1.19,ambientC:23},29),
  track("desert","Desert Runway","Hot asphalt",{...dryStrip,grip:.78,rollingCoefficient:.018,airDensityKgM3:1.09,ambientC:38},49),
  track("industrial","Industrial Drag Strip","Worn concrete",{...dryStrip,grip:.72,rollingCoefficient:.019,ambientC:22},27),
  track("international","International Racing Circuit","Prepared circuit asphalt",{...dryStrip,grip:1.08,rollingCoefficient:.012,airDensityKgM3:1.17,ambientC:26},32),
]);
export interface RaceSelection{readonly trackId:string;readonly distanceId:DistanceId}
export const defaultRaceSelection:RaceSelection=Object.freeze({trackId:"professional",distanceId:"quarter"});
export function resolveTrack(selection:RaceSelection){
  const definition=tracks.find(t=>t.id===selection.trackId);
  if(!definition||!Object.prototype.hasOwnProperty.call(raceDistances,selection.distanceId))throw new RangeError("Unknown race configuration");
  return Object.freeze({definition,distanceId:selection.distanceId,distanceM:raceDistances[selection.distanceId]});
}
export type RaceTrack=ReturnType<typeof resolveTrack>;
export const checkpoints=Object.freeze([
  {id:"60ft",label:"60 ft",distanceM:18.288,trap:false},
  {id:"330ft",label:"330 ft",distanceM:100.584,trap:false},
  {id:"eighth",label:"1/8 mile",distanceM:201.168,trap:true},
  {id:"1000ft",label:"1,000 ft",distanceM:304.8,trap:false},
  {id:"quarter",label:"1/4 mile",distanceM:402.336,trap:true},
  {id:"half",label:"1/2 mile",distanceM:804.672,trap:true},
  {id:"mile",label:"1 mile",distanceM:1609.344,trap:true},
].map(c=>Object.freeze(c)));
export const applicableCheckpoints=(track:RaceTrack)=>checkpoints.filter(c=>c.distanceM<=track.distanceM);

import {describe,expect,it} from "vitest";
import {tracks,raceDistances,resolveTrack,applicableCheckpoints,type DistanceId} from "./tracks";
import {forwardCrossing,trapSpeed,TRAP_LENGTH_M} from "./timing";
import {idleRace,synchronizeRace,advanceRace,MAX_RACE_MS} from "./session";
import {appendBounded,MAX_SAMPLES} from "./telemetry";
import {parkedVehicle} from "../physics/vehicle";
import {parkedPowertrain} from "../powertrain/assembly";
import {vehicleRegistry} from "../vehicles/catalog";
import {idleBurnout,transitionBurnout} from "../burnout/session";
import type {RaceStart} from "../burnout/raceHandoff";
const configuration=vehicleRegistry.stockConfiguration("prototype-rwd");
const power=parkedPowertrain(vehicleRegistry.resolveConfiguration(configuration));
const v=(distanceM:number,speedMps=40)=>({...parkedVehicle(20),distanceM,speedMps});
function startRace(distanceId:DistanceId){
  const track=resolveTrack({trackId:"professional",distanceId});
  const start:RaceStart={configuration,road:track.definition.road,burnout:transitionBurnout(transitionBurnout(idleBurnout,"prepare"),"skip"),treeMode:"pro",
    reactionMs:200,greenElapsedMs:1000,departureElapsedMs:1200,snapshotTick:73,snapshotElapsedMs:1216.6666666667,
    startBeamM:5,distanceAfterBeamM:.5,vehicle:v(5.5),powertrain:power};
  return synchronizeRace(synchronizeRace(idleRace,{phase:"awaitingLaunch"},track),{phase:"active",start},track);
}
describe("R01–R05 race domain",()=>{
  it("resolves exactly three distances and six distinct closed courses",()=>{
    expect(raceDistances).toEqual({quarter:402.336,half:804.672,mile:1609.344});
    expect(tracks).toHaveLength(6);
    expect(new Set(tracks.map(t=>t.id)).size).toBe(6);
    expect(new Set(tracks.map(t=>t.road.grip)).size).toBe(6);
    expect(()=>resolveTrack({trackId:"bad",distanceId:"quarter"})).toThrow();
    expect(()=>resolveTrack({trackId:"professional",distanceId:"bad" as DistanceId})).toThrow();
  });
  it("interpolates forward crossing and never treats reverse travel as a finish",()=>{
    expect(forwardCrossing(v(10,20),v(12,24),100,120,11)).toEqual({elapsedMs:110,speedMps:22});
    expect(forwardCrossing(v(12),v(10),100,120,11)).toBeNull();
    expect(forwardCrossing(v(11),v(12),100,120,11)).toBeNull();
    expect(trapSpeed({elapsedMs:1000,speedMps:30},{elapsedMs:1500,speedMps:50})).toBeCloseTo(TRAP_LENGTH_M*2);
    expect(trapSpeed(undefined,{elapsedMs:1500,speedMps:50})).toBeNull();
  });
  it.each(Object.keys(raceDistances) as DistanceId[])("finishes %s at the exact beam with only applicable splits and independent RT",distanceId=>{
    let race=startRace(distanceId);
    if(race.phase!=="racing")throw Error("Missing start");
    const {start,track}=race.run;
    expect(race.run.elapsedMs).toBeCloseTo(16.6666666667);
    expect(advanceRace(race,start.vehicle,start.vehicle,power,power,start.snapshotTick,start.snapshotElapsedMs)).toBe(race);
    let before=start.vehicle;
    let tick=start.snapshotTick;
    while(race.phase==="racing"&&tick<5000){
      const after=v(before.distanceM+40/60);
      race=advanceRace(race,before,after,power,power,++tick,start.snapshotElapsedMs+(tick-start.snapshotTick)*1000/60);
      before=after;
    }
    expect(race.phase).toBe("finished");
    if(race.phase!=="finished")throw Error("No finish");
    expect(race.result.etMs).toBeCloseTo(16.6666666667+(track.distanceM-.5)/40*1000,6);
    expect(race.result.totalMs-race.result.etMs).toBeCloseTo(200);
    expect(race.result.trapMps).toBeCloseTo(40);
    expect(race.run.splits.map(s=>s.id)).toEqual(applicableCheckpoints(track).map(s=>s.id));
    expect(race.run.samples.length).toBeLessThanOrEqual(MAX_SAMPLES);
    expect(advanceRace(race,before,v(before.distanceM+10),power,power,++tick,100000)).toBe(race);
  });
  it("aborts at timeout without manufacturing an ET result",()=>{
    const race=startRace("quarter");
    const end=advanceRace(race,v(5.5,0),v(5.5,0),power,power,10873,1200+MAX_RACE_MS+1);
    expect(end).toMatchObject({phase:"aborted",reason:"raceTimeout",run:{elapsedMs:MAX_RACE_MS}});
    expect("result" in end).toBe(false);
  });
  it("bounds telemetry storage without mutating prior arrays",()=>{
    const prior=Object.freeze([1,2,3]);
    expect(appendBounded(prior,4,3)).toEqual([2,3,4]);
    expect(prior).toEqual([1,2,3]);
  });
});

import { beginRaceTiming } from "./timing";
import { describe, expect, it } from "vitest";
import { QUARTER_MILE_M, QUARTER_MILE_LIMIT_MS, quarterMileFinish, quarterMileProgress } from "./quarterMile";
import { raceDistances, resolveRaceDistance, raceDistanceFinish, raceDistanceProgress, type RaceDistanceId } from "./distances";
import { advanceRaceDistance, idleRace, synchronizeRace, type RaceState } from "./session";
import { vehicleRegistry } from "../vehicles/catalog";
import { parkedVehicle } from "../physics/vehicle";
import { parkedPowertrain } from "../powertrain/assembly";
import { dryStrip } from "../physics/resistance";
import { idleBurnout, transitionBurnout } from "../burnout/session";
import type { RaceStart } from "../burnout/raceHandoff";

const configuration=vehicleRegistry.stockConfiguration("kairo-d300-ec-2026");
const start:RaceStart=Object.freeze({configuration,road:dryStrip,burnout:transitionBurnout(transitionBurnout(idleBurnout,"prepare"),"skip"),
  treeMode:"pro",reactionMs:200,greenElapsedMs:1000,departureElapsedMs:1200,snapshotTick:73,snapshotElapsedMs:73*1000/60,
  startBeamM:5,distanceAfterBeamM:.5,vehicle:{...parkedVehicle(20),distanceM:5.5},
  powertrain:parkedPowertrain(vehicleRegistry.resolveConfiguration(configuration))});
const race:RaceState=Object.freeze({phase:"racing",distanceId:"quarter",trackId:"professional",start,timing:beginRaceTiming(start)});
const beam=start.startBeamM+QUARTER_MILE_M;
const motion=(distanceM:number)=>({distanceM,speedMps:40,accelerationMps2:0});

describe("R02 quarter-mile finish",()=>{
  it("uses exact 402.336 m relative to departure beam and clamps display progress",()=>{
    expect(QUARTER_MILE_M).toBe(402.336);
    expect(quarterMileProgress(start,motion(5.5))).toBeCloseTo(.5);
    expect(quarterMileProgress(start,motion(4))).toBe(0);
    expect(quarterMileProgress(start,motion(beam+1))).toBe(402.336);
  });
  it("detects an interpolated crossing and excludes RT from basic elapsed time",()=>{
    const finish=quarterMileFinish(start,motion(beam-.25),motion(beam+.75),2000,2020,122);
    expect(finish).toEqual({distanceM:402.336,finishBeamM:beam,crossingElapsedMs:2005,etMs:805,snapshotTick:122});
    expect(Object.isFrozen(finish)).toBe(true);
  });
  it("counts an exact beam endpoint and not a point already beyond or reverse crossing",()=>{
    expect(quarterMileFinish(start,motion(beam-1),motion(beam),2000,2020,122)?.etMs).toBe(820);
    expect(quarterMileFinish(start,motion(beam),motion(beam+1),2000,2020,122)).toBeNull();
    expect(quarterMileFinish(start,motion(beam+1),motion(beam-1),2000,2020,122)).toBeNull();
    expect(quarterMileFinish(start,motion(beam-2),motion(beam-1),2000,2020,122)).toBeNull();
  });
  it("does not repeat the handoff tick and ignores non-racing states",()=>{
    expect(advanceRaceDistance(race,motion(beam-1),motion(beam),1200,1216.67,73)).toBe(race);
    expect(advanceRaceDistance(idleRace,motion(beam-1),motion(beam),2000,2020,122)).toBe(idleRace);
  });
  it("finishes once and remains terminal even when the handoff stops",()=>{
    const ended=advanceRaceDistance(race,motion(beam-1),motion(beam+1),2000,2020,122);
    expect(ended).toMatchObject({phase:"finished",start,finish:{etMs:810}});
    expect(advanceRaceDistance(ended,motion(beam-1),motion(beam+1),2000,2020,122)).toBe(ended);
    expect(synchronizeRace(ended,{phase:"stopped",start,reason:"raceFinished"})).toBe(ended);
  });
  it("aborts timeout without finish and gives precedence only to crossings within the limit",()=>{
    const end=start.departureElapsedMs+QUARTER_MILE_LIMIT_MS;
    expect(advanceRaceDistance(race,motion(0),motion(0),end-10,end,10873)).toMatchObject({phase:"aborted",reason:"raceTimeout"});
    expect(advanceRaceDistance(race,motion(beam-1),motion(beam+1),end-15,end+5,10873)).toMatchObject({phase:"finished"});
    const late=advanceRaceDistance(race,motion(beam-1),motion(beam+1),end-5,end+15,10873);
    expect(late).toMatchObject({phase:"aborted",reason:"raceTimeout"});
    expect("finish" in late).toBe(false);
  });
  it("rejects malformed timing segments rather than manufacturing a finish",()=>{
    expect(()=>quarterMileFinish(start,motion(beam-1),motion(NaN),2000,2020,122)).toThrow(RangeError);
    expect(()=>quarterMileFinish(start,motion(beam-1),motion(beam),2000,2000,122)).toThrow(RangeError);
  });
});

describe("R03 shared distance detector",()=>{
  it("exposes exactly three immutable distances and rejects unknown ids",()=>{
    expect(raceDistances).toEqual({quarter:402.336,half:804.672,mile:1609.344});
    expect(Object.isFrozen(raceDistances)).toBe(true);
    expect(()=>resolveRaceDistance("unknown" as RaceDistanceId)).toThrow(RangeError);
    expect(()=>resolveRaceDistance("toString" as RaceDistanceId)).toThrow(RangeError);
  });
  it.each(["half","mile"] as const)("ignores shorter beams and finishes only at selected %s",distanceId=>{
    const waiting=synchronizeRace(idleRace,{phase:"awaitingLaunch"},distanceId);
    let running=synchronizeRace(waiting,{phase:"active",start},"quarter");
    let tick=90, time=1500;
    expect(running).toMatchObject({phase:"racing",distanceId});
    const finishBeam=start.startBeamM+raceDistances[distanceId];
    for(const shorter of Object.values(raceDistances).filter(d=>d<raceDistances[distanceId])){
      const shortBeam=start.startBeamM+shorter;
      running=advanceRaceDistance(running,motion(shortBeam-1),motion(shortBeam+1),time,time+20,tick++);
      expect(running).toMatchObject({phase:"racing",distanceId});
      if(running.phase!=="racing")throw Error("Shorter beam ended race");
      expect(running.timing.splits.some(s=>s.distanceM===shorter)).toBe(true);
      time+=100;
    }
    expect(raceDistanceProgress(distanceId,start,motion(finishBeam+5))).toBe(raceDistances[distanceId]);
    expect(raceDistanceFinish(distanceId,start,motion(finishBeam+1),motion(finishBeam-1),2000,2020,122)).toBeNull();
    const end=advanceRaceDistance(running,motion(finishBeam-1),motion(finishBeam+1),2000,2020,122);
    expect(end).toMatchObject({phase:"finished",distanceId,finish:{distanceM:raceDistances[distanceId],finishBeamM:finishBeam,etMs:810}});
    expect(advanceRaceDistance(end,motion(finishBeam-1),motion(finishBeam+1),2000,2020,122)).toBe(end);
  });
  it.each(["half","mile"] as const)("applies the same timeout to %s",distanceId=>{
    const running=synchronizeRace(synchronizeRace(idleRace,{phase:"awaitingLaunch"},distanceId),{phase:"active",start});
    const end=start.departureElapsedMs+QUARTER_MILE_LIMIT_MS;
    expect(advanceRaceDistance(running,motion(5.5),motion(5.5),end-10,end,10873)).toMatchObject({phase:"aborted",distanceId,reason:"raceTimeout"});
  });
});

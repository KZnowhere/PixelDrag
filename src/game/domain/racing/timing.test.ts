import { describe, expect, it } from "vitest";
import type { RaceStart } from "../burnout/raceHandoff";
import { idleBurnout, transitionBurnout } from "../burnout/session";
import { parkedVehicle } from "../physics/vehicle";
import { parkedPowertrain } from "../powertrain/assembly";
import { dryStrip } from "../physics/resistance";
import { vehicleRegistry } from "../vehicles/catalog";
import { raceDistances, RACE_LIMIT_MS, type RaceDistanceId } from "./distances";
import { forwardBeamCrossing } from "./beam";
import { applicableCheckpoints, beginRaceTiming, TRAP_LENGTH_M } from "./timing";
import { advanceRaceDistance, idleRace, synchronizeRace, type RaceState } from "./session";

const configuration=vehicleRegistry.stockConfiguration("kairo-d300-ec-2026");
const start:RaceStart=Object.freeze({configuration,road:dryStrip,
  burnout:transitionBurnout(transitionBurnout(idleBurnout,"prepare"),"skip"),
  treeMode:"pro",reactionMs:200,greenElapsedMs:1000,departureElapsedMs:1200,
  snapshotTick:73,snapshotElapsedMs:73*1000/60,startBeamM:5,distanceAfterBeamM:.5,
  vehicle:{...parkedVehicle(20),distanceM:5.5},powertrain:parkedPowertrain(vehicleRegistry.resolveConfiguration(configuration))});
const motion=(distanceM:number,speedMps=40)=>({distanceM:start.startBeamM+distanceM,speedMps,accelerationMps2:0});
function running(id:RaceDistanceId): Extract<RaceState,{phase:"racing"}>{
  const result=synchronizeRace(synchronizeRace(idleRace,{phase:"awaitingLaunch"},id),{phase:"active",start});
  if(result.phase!=="racing")throw Error("No race");
  return result;
}

describe("R05 timing and checkpoints",()=>{
  it("uses shared beam interpolation for time and crossing speed",()=>{
    expect(forwardBeamCrossing(motion(10,20),motion(14,28),2000,2020,start.startBeamM+11))
      .toEqual({elapsedMs:2005,speedMps:22});
    expect(forwardBeamCrossing(motion(14),motion(10),2000,2020,start.startBeamM+11)).toBeNull();
    expect(forwardBeamCrossing(motion(11),motion(12),2000,2020,start.startBeamM+11)).toBeNull();
    expect(()=>forwardBeamCrossing(motion(10,NaN),motion(14),2000,2020,start.startBeamM+11)).toThrow(RangeError);
  });
  it("initializes ET from fractional post-launch tick without adding reaction time twice",()=>{
    const timing=beginRaceTiming(start);
    expect(timing.elapsedMs).toBeCloseTo(start.snapshotElapsedMs-start.departureElapsedMs);
    expect(timing.totalMs).toBeCloseTo(start.snapshotElapsedMs-start.greenElapsedMs);
    expect(timing.reactionMs).toBe(200);
    expect(timing.splits).toEqual([]);
  });
  it.each(Object.keys(raceDistances) as RaceDistanceId[])("records only applicable checkpoints and exact finish on %s",id=>{
    const race=running(id),distance=raceDistances[id];
    const end=advanceRaceDistance(race,motion(.5),motion(distance+10),start.snapshotElapsedMs,
      start.snapshotElapsedMs+(distance+10-.5)/40*1000,74);
    expect(end.phase).toBe("finished");
    if(end.phase!=="finished")throw Error("No finish");
    const expected=applicableCheckpoints(id);
    expect(end.timing.splits.map(s=>s.id)).toEqual(expected.map(s=>s.id));
    expect(end.timing.splits).toHaveLength(expected.length);
    for(const [i,split] of end.timing.splits.entries()){
      expect(split.etMs).toBeCloseTo(start.snapshotElapsedMs-start.departureElapsedMs+(split.distanceM-.5)/40*1000,7);
      expect(split.crossingSpeedMps).toBeCloseTo(40);
      if(expected[i].trap)expect(split.trapSpeedMps).toBeCloseTo(40);
      else expect(split.trapSpeedMps).toBeNull();
    }
    expect(end.finish.etMs).toBeCloseTo(end.timing.splits.at(-1)!.etMs);
    expect(end.finish.totalMs).toBeCloseTo(end.finish.etMs+200);
    expect(end.finish.finishSpeedMps).toBeCloseTo(40);
    expect(end.finish.trapSpeedMps).toBeCloseTo(40);
    expect(end.finish.splits).toBe(end.timing.splits);
    expect(end.timing.elapsedMs).toBeCloseTo(end.finish.etMs);
    expect(Object.isFrozen(end.finish)).toBe(true);
    expect(Object.isFrozen(end.timing.splits)).toBe(true);
  });
  it.each(Object.keys(raceDistances) as RaceDistanceId[])("locks timing on exact contact and ignores subsequent motion on %s",id=>{
    const distance=raceDistances[id],beforeMs=start.snapshotElapsedMs,afterMs=beforeMs+20;
    const end=advanceRaceDistance(running(id),motion(distance-1,45),motion(distance,55),beforeMs,afterMs,74);
    if(end.phase!=="finished")throw Error("No finish");
    expect(end.finish.crossingElapsedMs).toBe(afterMs);
    expect(end.finish.finishSpeedMps).toBe(55);
    expect(advanceRaceDistance(end,motion(distance),motion(distance+2),afterMs,afterMs+20,75)).toBe(end);
    expect(advanceRaceDistance(end,motion(distance+2),motion(distance-1),afterMs+20,afterMs+40,76)).toBe(end);
    expect(advanceRaceDistance(end,motion(distance-1),motion(distance+1),afterMs+40,afterMs+60,77)).toBe(end);
  });
  it("measures trap entry and exit on different ticks and never substitutes crossing speed",()=>{
    const beam=201.168,entry=beam-TRAP_LENGTH_M;
    const first=advanceRaceDistance(running("quarter"),motion(entry-2,20),motion(entry+2,24),2000,2200,100);
    if(first.phase!=="racing")throw Error("No race");
    expect(first.timing.trapEntriesMs.eighth).toBeCloseTo(2100);
    const second=advanceRaceDistance(first,motion(entry+2,24),motion(beam-2,30),2200,2800,101);
    if(second.phase!=="racing")throw Error("No race");
    const third=advanceRaceDistance(second,motion(beam-2,30),motion(beam+2,34),2800,3000,102);
    if(third.phase!=="racing")throw Error("No race");
    const split=third.timing.splits.find(s=>s.id==="eighth")!;
    expect(split.etMs).toBeCloseTo(1700);
    expect(split.crossingSpeedMps).toBeCloseTo(32);
    expect(split.trapSpeedMps).toBeCloseTo(TRAP_LENGTH_M/.8);
    expect(split.trapSpeedMps).not.toBeCloseTo(split.crossingSpeedMps);
  });
  it("leaves trap speed unavailable if entry crossing is missing",()=>{
    const result=advanceRaceDistance(running("quarter"),motion(200),motion(202),2000,2020,100);
    if(result.phase!=="racing")throw Error("No race");
    expect(result.timing.splits).toEqual([expect.objectContaining({id:"eighth",trapSpeedMps:null})]);
  });
  it("does not duplicate a recorded split after reversal, re-crossing or repeated tick",()=>{
    const first=advanceRaceDistance(running("quarter"),motion(18),motion(19),2000,2020,100);
    if(first.phase!=="racing")throw Error("No race");
    expect(advanceRaceDistance(first,motion(18),motion(19),2000,2020,100)).toBe(first);
    const reverse=advanceRaceDistance(first,motion(19),motion(18),2020,2040,101);
    if(reverse.phase!=="racing")throw Error("No race");
    const again=advanceRaceDistance(reverse,motion(18),motion(19),2040,2060,102);
    if(again.phase!=="racing")throw Error("No race");
    expect(again.timing.splits).toBe(first.timing.splits);
    expect(again.timing.splits).toHaveLength(1);
    expect(again.timing.elapsedMs).toBe(860);
  });
  it("stops timing at timeout and ignores crossings after the cutoff",()=>{
    const cutoff=start.departureElapsedMs+RACE_LIMIT_MS;
    const result=advanceRaceDistance(running("quarter"),motion(17),motion(20),cutoff-5,cutoff+15,10873);
    expect(result).toMatchObject({phase:"aborted",reason:"raceTimeout",timing:{elapsedMs:RACE_LIMIT_MS,splits:[]}});
    expect("finish" in result).toBe(false);
  });
  it("preserves partial timing on abort and never creates timing or a finish for red lights",()=>{
    const race=advanceRaceDistance(running("quarter"),motion(18),motion(19),2000,2020,100);
    if(race.phase!=="racing")throw Error("No race");
    const aborted=synchronizeRace(race,{phase:"stopped",start,reason:"pause"});
    expect(aborted).toMatchObject({phase:"aborted",timing:race.timing});
    expect(advanceRaceDistance(aborted,motion(400),motion(403),2020,2040,101)).toBe(aborted);
    const invalid=synchronizeRace(synchronizeRace(idleRace,{phase:"awaitingLaunch"}),
      {phase:"invalid",reason:"falseStart",reactionMs:-50});
    expect(invalid).toMatchObject({phase:"invalid",reactionMs:-50});
    expect("timing" in invalid).toBe(false);
    expect("finish" in invalid).toBe(false);
  });
});

import { builds, factory, ownedGarage } from "./ownedRuntime.testSupport";
import {describe,expect,it,vi} from "vitest";
import { ownedRuntime as createGameRuntime } from "./ownedRuntime.testSupport";
import {STEP_MS} from "./clock";
import {RUNOFF_MAX_TICKS,runoffAtRest} from "../domain/racing/runoff";
import {canReady,stagingPosition} from "../domain/burnout/staging";
import {treeSchedules,type TreeMode} from "../domain/burnout/tree";
import {vehicleRegistry} from "../domain/vehicles/catalog";
import {tracks,resolveTrack,type TrackId} from "../domain/racing/tracks";
import {racingHud} from "../presentation/racing/hudModel";
import {applicableCheckpoints,TRAP_LENGTH_M} from "../domain/racing/timing";
import {raceDistances,type RaceDistanceId} from "../domain/racing/distances";

// Same physical binary pedal approach as verified B06; no injection into runtime state.
function readyGame(distanceId:RaceDistanceId="quarter",trackId:TrackId="professional",configuration=factory,burnout=false){
  const game=createGameRuntime();
  game.updateGarage(ownedGarage(configuration));game.configureRaceDistance(distanceId);game.configureTrack(trackId);
  const advance=()=>game.advance(STEP_MS);
  game.prepareBurnout();
  if(burnout){
    game.beginBurnout();
    game.input.keyDown("Space");game.input.keyDown("KeyE");advance();game.input.keyUp("KeyE");
    for(let i=0;i<60;i++)advance();
    game.input.keyUp("Space");game.input.keyDown("KeyS");game.input.keyDown("KeyW");
    for(let i=0;i<120;i++)advance();
    game.input.keyUp("KeyW");game.input.keyDown("Space");
    for(let i=0;i<120;i++)advance();
    const prepared=game.getSnapshot();
    game.finishBurnout();game.beginStaging();
    expect(game.getSnapshot().vehicle).toBe(prepared.vehicle);
    expect(game.getSnapshot().powertrain).toBe(prepared.powertrain);
  }else{
    game.skipBurnout();game.beginStaging();
    game.input.keyDown("Space");game.input.keyDown("KeyE");advance();game.input.keyUp("KeyE");
    for(let i=0;i<60;i++)advance();
  }
  for(let i=0;i<1500;i++){
    const state=game.getSnapshot(),offset=stagingPosition(state.staging,state.vehicle.distanceM);
    if(canReady(state.staging,state.vehicle,state.powertrain)||state.staging.phase==="cancelled")break;
    if(offset>=.64||state.vehicle.speedMps>.35){
      game.input.keyUp("KeyW");game.input.keyDown("Space");game.input.keyDown("KeyS");
    }else{
      game.input.keyUp("KeyS");game.input.keyUp("Space");game.input.keyDown("KeyW");
    }
    advance();
  }
  expect(canReady(game.getSnapshot().staging,game.getSnapshot().vehicle,game.getSnapshot().powertrain)).toBe(true);
  game.input.keyUp("KeyW");game.input.keyDown("Space");game.input.keyDown("KeyS");
  game.configureLaunch(true,3000);game.armStaging();
  game.input.keyDown("KeyW");
  for(let i=0;i<90;i++)advance();
  expect(game.getSnapshot().staging.phase).toBe("ready");
  return game;
}
describe("B07 actual runtime tree",()=>{
  it.each(["sportsman","pro"] as TreeMode[])("launches on actual beam crossing after %s green, keeps RT separate from practice duration",mode=>{
    const game=readyGame();
    const before=game.getSnapshot();
    game.startTree(mode);
    expect(game.getSnapshot().vehicle).toBe(before.vehicle);
    expect(game.getSnapshot().powertrain).toBe(before.powertrain);
    game.releasePractice();
    expect(game.getSnapshot().staging.phase).toBe("ready");
    for(let i=0;i<treeSchedules[mode].greenTick;i++)game.advance(STEP_MS);
    expect(game.getSnapshot().tree).toMatchObject({phase:"green",reactionMs:null});
    game.input.keyUp("Space");game.input.keyUp("KeyS");
    for(let i=0;i<300 && game.getSnapshot().tree.phase==="green";i++)game.advance(STEP_MS);
    const launched=game.getSnapshot();
    expect(launched.tree.phase).toBe("launched");
    expect(launched.tree.reactionMs).toBeGreaterThanOrEqual(0);
    expect(launched.staging).toMatchObject({phase:"launched",launchTicks:0});
    for(let i=0;i<180;i++)game.advance(STEP_MS);
    expect(game.getSnapshot().staging).toMatchObject({phase:"completed",launchTicks:180});
    expect(game.getSnapshot().tree).toBe(launched.tree);
    expect(game.getSnapshot().raceTelemetry).toBeNull();
    expect(game.getSnapshot().race.phase).toBe("idle");
  });
  it("red-lights a real early departure and stops without results or rewards",()=>{
    const game=readyGame(),progress=game.getProgress();
    game.startTree("sportsman");
    game.input.keyUp("Space");game.input.keyUp("KeyS");
    for(let i=0;i<120&&game.getSnapshot().tree.phase==="countdown";i++)game.advance(STEP_MS);
    expect(game.getSnapshot().tree.phase).toBe("red");
    expect(game.getSnapshot().tree.reactionMs).toBeLessThan(0);
    expect(game.getSnapshot()).toMatchObject({status:"paused",staging:{phase:"cancelled"}});
    expect(game.getProgress()).toEqual(progress);
  });
  it.each(["pause","visibility","frameDelay"] as const)("invalidates waiting timing on %s",reason=>{
    const game=readyGame();game.startTree("pro");
    if(reason==="pause")game.pause();else if(reason==="visibility")game.discardFrameRemainder();else game.advance(101);
    expect(game.getSnapshot()).toMatchObject({status:"paused",tree:{phase:"cancelled",reason,reactionMs:null}});
    expect(game.getClockStatus().pendingSteps).toBe(0);
    game.reset();expect(game.getSnapshot().tree.phase).toBe("idle");
  });
  it("cannot start before staging or bypass countdown with untimed release",()=>{
    const game=createGameRuntime();game.startTree("pro");
    expect(game.getSnapshot().tree.phase).toBe("idle");
    const ready=readyGame();ready.startTree("pro");ready.startTree("sportsman");ready.releasePractice();
    expect(ready.getSnapshot().tree.mode).toBe("pro");
    expect(ready.getSnapshot().staging.phase).toBe("ready");
  });
});

describe("B08 race handoff integration",()=>{
  function launchRace(mode:TreeMode="pro",distanceId:RaceDistanceId="quarter",trackId:TrackId="professional",configuration=factory,burnout=false){
    const game=readyGame(distanceId,trackId,configuration,burnout);
    const started=vi.fn();
    game.on("raceStarted",started);
    const progress=game.getProgress(),before=game.getSnapshot();
    expect(racingHud(before,game.input.getSnapshot().held).canStartTree).toBe(true);
    game.startTree(mode,"race");
    expect(game.getSnapshot().raceHandoff.phase).toBe("awaitingLaunch");
    expect(game.getSnapshot().race).toMatchObject({phase:"awaitingLaunch",distanceId});
    expect(game.getSnapshot().vehicle).toBe(before.vehicle);
    expect(game.getSnapshot().powertrain).toBe(before.powertrain);
    game.releasePractice();
    expect(game.getSnapshot().staging.phase).toBe("ready");
    for(let i=0;i<treeSchedules[mode].greenTick;i++)game.advance(STEP_MS);
    expect(game.getSnapshot().tree.phase).toBe("green");
    expect(racingHud(game.getSnapshot(),game.input.getSnapshot().held)).toMatchObject({lights:{green:true,red:false},twoStep:false,canStartTree:false});
    expect(started).not.toHaveBeenCalled();
    game.input.keyUp("Space");game.input.keyUp("KeyS");
    for(let i=0;i<300 && game.getSnapshot().tree.phase==="green";i++)game.advance(STEP_MS);
    const launched=game.getSnapshot();
    expect(launched.raceHandoff.phase).toBe("active");
    if(launched.raceHandoff.phase!=="active")throw Error("Race handoff missing");
    const start=launched.raceHandoff.start;
    expect(started).toHaveBeenCalledExactlyOnceWith(start);
    expect(start.vehicle).toBe(launched.vehicle);
    expect(start.powertrain).toBe(launched.powertrain);
    expect(start.burnout).toBe(launched.burnout);
    expect(start.reactionMs).toBe(launched.tree.reactionMs);
    expect(start.snapshotTick).toBe(launched.tick);
    expect(start.snapshotElapsedMs).toBe(launched.elapsedMs);
    expect(start.departureElapsedMs).toBeLessThanOrEqual(start.snapshotElapsedMs+1e-6);
    expect(start.snapshotElapsedMs-start.departureElapsedMs).toBeLessThanOrEqual(STEP_MS+1e-6);
    expect(start.distanceAfterBeamM).toBeGreaterThan(0);
    expect(launched.staging.phase).toBe("handedOff");
    expect(launched.race.phase).toBe("racing");
    if(launched.race.phase!=="racing")throw Error("Missing R01 state");
    expect(launched.race.start).toBe(start);
    expect(launched.race.distanceId).toBe(distanceId);
    expect(launched.race.trackId).toBe(trackId);
    expect(launched.race.timing.elapsedMs).toBeCloseTo(start.snapshotElapsedMs-start.departureElapsedMs);
    expect(launched.race.timing.splits).toEqual([]);
    expect(launched.raceTelemetry).toMatchObject({start,closed:false,samples:[expect.objectContaining({tick:start.snapshotTick,rpm:start.powertrain.engine.rpm})]});
    expect(start.road).toBe(resolveTrack(trackId).road);
    expect(launched.status).toBe("running");
    expect(game.getProgress()).toEqual(progress);
    return {game,start,started,progress};
  }
  it.each(["sportsman","pro"] as TreeMode[])("hands off exactly once on %s green and continues beyond the practice cap",mode=>{
    const {game,start,started,progress}=launchRace(mode);
    const tick=game.getSnapshot().tick;
    for(let i=0;i<240;i++)game.advance(STEP_MS);
    const later=game.getSnapshot();
    expect(later.tick).toBe(tick+240);
    expect(later.status).toBe("running");
    expect(later.raceHandoff).toMatchObject({phase:"active",start});
    expect(later.race).toMatchObject({phase:"racing",start});
    expect(later.vehicle.distanceM).toBeGreaterThan(start.vehicle.distanceM+1);
    expect(later.vehicle).not.toBe(start.vehicle);
    expect(start.vehicle.distanceM-start.startBeamM).toBe(start.distanceAfterBeamM);
    expect(started).toHaveBeenCalledTimes(1);
    expect(game.getProgress()).toEqual(progress);
    game.stopRacePreview();
    expect(game.getSnapshot()).toMatchObject({status:"paused",raceHandoff:{phase:"stopped",reason:"previewStopped",start},race:{phase:"aborted",reason:"previewStopped",start}});
    game.start();game.advance(STEP_MS);
    expect(game.getSnapshot().tick).toBe(later.tick);
  });
  const matrix=builds.flatMap(configuration=>
    tracks.flatMap(track=>(Object.keys(raceDistances) as RaceDistanceId[]).map(distanceId=>({configuration,trackId:track.id,distanceId,burnout:false}))));
  it.each([...matrix,{configuration:factory,trackId:"professional" as const,distanceId:"quarter" as const,burnout:true}])("R08 physical $configuration / $trackId / $distanceId / burnout=$burnout",({distanceId,trackId,configuration,burnout})=>{
    const {game,start,started,progress}=launchRace("pro",distanceId,trackId,configuration,burnout);
    expect(start.configuration).toEqual(configuration);
    if(burnout)expect(start.burnout.phase).toBe("completed");
    const samplesByTick=new Map<number,{vehicle:ReturnType<typeof game.getSnapshot>["vehicle"];powertrain:ReturnType<typeof game.getSnapshot>["powertrain"];throttle:number;brake:number;clutch:number}>();
    const off=game.on("tick",({tick,input})=>{
      const snapshot=game.getSnapshot();
      if(snapshot.raceTelemetry?.samples.at(-1)?.tick===tick)samplesByTick.set(tick,{vehicle:snapshot.vehicle,powertrain:snapshot.powertrain,throttle:input.throttle,brake:input.brake,clutch:input.clutch});
    });
    const distanceM=raceDistances[distanceId];
    const initial=game.getSnapshot();
    game.configureRaceDistance(distanceId==="quarter"?"mile":"quarter");
    game.configureTrack(trackId==="professional"?"airport":"professional");
    expect(game.getSnapshot()).toBe(initial);
    const finished=vi.fn();
    let crossing: ReturnType<typeof game.getSnapshot> | undefined;
    game.on("raceFinished",finish=>{finished(finish);crossing=game.getSnapshot();});
    const car=vehicleRegistry.resolveConfiguration(start.configuration);
    let shifting=false;
    for(let i=0;i<10801 && game.getSnapshot().race.phase==="racing";i++){
      const {gearbox,engine}=game.getSnapshot().powertrain;
      if(shifting){
        if(gearbox.shiftRemainingS===0){game.input.keyUp("Space");game.input.keyDown("KeyW");shifting=false;}
      }else if(gearbox.gear<car.transmission.forwardRatios.length && engine.rpm>=car.engine.redlineRpm*.95 && gearbox.shiftRemainingS===0){
        game.input.keyUp("KeyW");game.input.keyDown("Space");game.input.keyDown("KeyE");
        game.advance(STEP_MS);game.input.keyUp("KeyE");shifting=true;continue;
      }
      // Near finish, intentionally request a multi-tick frame. Official timing freezes at the beam, while leftover steps may enter runoff.
      const remaining=start.startBeamM+distanceM-game.getSnapshot().vehicle.distanceM;
      game.advance(remaining<5?STEP_MS*4:STEP_MS);
    }
    const end=crossing;
    if(!end)throw Error("Missing finish event snapshot");
    expect(end.race.phase).toBe("finished");
    expect(game.getSnapshot().race).toBe(end.race);
    expect(game.getSnapshot().tick-end.tick).toBeLessThanOrEqual(3);
    if(end.race.phase!=="finished")throw Error("Missing selected-distance finish");
    expect(end.race.start).toBe(start);
    expect(end.race.distanceId).toBe(distanceId);
    expect(end.race.trackId).toBe(trackId);
    expect(end.race.finish.distanceM).toBe(distanceM);
    expect(end.race.finish.etMs).toBeGreaterThan(0);
    const timing=end.race.timing;
    const checkpoints=applicableCheckpoints(distanceId);
    expect(timing.splits.map(s=>s.id)).toEqual(checkpoints.map(c=>c.id));
    expect(end.race.finish.splits).toBe(timing.splits);
    expect(timing.elapsedMs).toBeCloseTo(end.race.finish.etMs);
    expect(end.race.finish.totalMs).toBeCloseTo(start.reactionMs+end.race.finish.etMs);
    expect(end.race.finish.reactionMs).toBe(start.reactionMs);
    for(const [i,split] of timing.splits.entries()){
      expect(split.etMs).toBeGreaterThan(i?timing.splits[i-1].etMs:0);
      expect(split.crossingSpeedMps).toBeGreaterThan(0);
      if(checkpoints[i].trap){
        expect(split.trapSpeedMps).toBeGreaterThan(0);
        expect(split.trapSpeedMps).toBeCloseTo(TRAP_LENGTH_M*1000/(start.departureElapsedMs+split.etMs-timing.trapEntriesMs[split.id]));
      }else expect(split.trapSpeedMps).toBeNull();
    }
    expect(end.race.finish.finishSpeedMps).toBe(timing.splits.at(-1)!.crossingSpeedMps);
    expect(end.race.finish.trapSpeedMps).toBe(timing.splits.at(-1)!.trapSpeedMps);
    const telemetry=end.raceTelemetry;
    if(!telemetry)throw Error("Missing telemetry");
    expect(telemetry.closed).toBe(true);
    expect(telemetry.start).toBe(start);
    expect(telemetry.samples[0].tick).toBe(start.snapshotTick);
    expect(telemetry.samples.at(-1)).toBe(telemetry.last);
    expect(telemetry.last.tick).toBe(end.tick);
    expect(telemetry.last.speedMps).toBe(end.vehicle.speedMps);
    expect(telemetry.last.etMs).toBeCloseTo(end.elapsedMs-start.departureElapsedMs);
    expect(telemetry.samples.length).toBeLessThanOrEqual(1802);
    expect(telemetry.samples.every((s,i)=>i===0||s.tick>telemetry.samples[i-1].tick)).toBe(true);
    expect(telemetry.shifts.length).toBeGreaterThan(0);
    for(const sample of telemetry.samples.slice(1)){
      const actual=samplesByTick.get(sample.tick);
      if(!actual)throw Error("Missing tick snapshot");
      expect(sample).toMatchObject({speedMps:actual.vehicle.speedMps,rpm:actual.powertrain.engine.rpm,
        gear:actual.powertrain.gearbox.gear,frontTempC:actual.vehicle.front.temperatureC,rearWear:actual.vehicle.rear.wear,
        throttle:actual.throttle,brake:actual.brake,clutch:actual.clutch});
      expect(Object.values(sample).every(Number.isFinite)).toBe(true);
    }
    off();
    expect(telemetry.peakSpeedMps).toBeGreaterThanOrEqual(end.race.finish.finishSpeedMps-1e-6);
    expect(telemetry.shifts.every(s=>s.etMs<=timing.elapsedMs+1e-9)).toBe(true);
    expect(racingHud(end,game.input.getSnapshot().held)).toMatchObject({phase:"finished",progressM:distanceM,remainingM:0,etMs:end.race.finish.etMs,rtMs:start.reactionMs,latestSplit:timing.splits.at(-1),pedals:{throttle:0,brake:0,clutch:0}});
    expect(end.race.finish.crossingElapsedMs-start.departureElapsedMs).toBeCloseTo(end.race.finish.etMs);
    expect(end.elapsedMs-end.race.finish.crossingElapsedMs).toBeGreaterThanOrEqual(-1e-6);
    expect(end.elapsedMs-end.race.finish.crossingElapsedMs).toBeLessThanOrEqual(STEP_MS+1e-6);
    expect(end.vehicle.distanceM-start.startBeamM).toBeGreaterThanOrEqual(distanceM-1e-9);
    expect(end.status).toBe("running");
    expect(end.raceHandoff).toMatchObject({phase:"stopped",reason:"raceFinished"});
    expect(end.postRace).toMatchObject({phase:"finishCrossed",finishTick:end.tick,resultsReady:true});
    expect(game.input.getSnapshot().held.throttle).toBe(false);
    expect(started).toHaveBeenCalledTimes(1);
    expect(finished).toHaveBeenCalledExactlyOnceWith(end.race.finish);
    const settled=game.getProgress();
    const passes=settled.player!.progression!.raceHistory;
    expect(passes).toHaveLength(1);
    expect(passes[0]).toMatchObject({id:end.raceReceipt!.recordId,etMs:end.race.finish.etMs,vehicleId:configuration.vehicleId});
    expect(settled.player!.credits).toBe(progress.player!.credits);
    for(let i=0;i<RUNOFF_MAX_TICKS&&game.getSnapshot().status==="running";i++){
      game.advance(STEP_MS);
      const s=game.getSnapshot();
      expect(s.race).toBe(end.race);expect(s.raceTelemetry).toBe(telemetry);
      expect(s.vehicle.speedMps).toBeGreaterThanOrEqual(0);
    }
    const stopped=game.getSnapshot();
    expect(stopped.status).toBe("paused");
    expect(stopped.postRace).toMatchObject({phase:"complete",completionReason:"stopped",resultsReady:true});
    expect(runoffAtRest(stopped.vehicle.speedMps,stopped.vehicle.front.omega,stopped.vehicle.rear.omega)).toBe(true);
    expect(stopped.vehicle.distanceM).toBeGreaterThan(end.vehicle.distanceM);
    expect(game.getClockStatus().pendingMs).toBe(0);
    expect(game.getProgress()).toEqual(settled);
    game.advance(1000);game.start();game.pause();game.stopRacePreview();
    expect(game.getSnapshot()).toBe(stopped);
    expect(finished).toHaveBeenCalledTimes(1);
    game.reset();expect(game.getSnapshot().race.phase).toBe("idle");
    expect(game.getSnapshot().raceDistanceId).toBe(distanceId);
    expect(game.getSnapshot().trackId).toBe(trackId);
    expect(game.getSnapshot().raceTelemetry).toBeNull();
  });
  it("R02 aborted race emits no finish event",()=>{
    const {game}=launchRace();
    const finished=vi.fn();game.on("raceFinished",finished);
    game.pause();game.advance(1000);
    expect(game.getSnapshot().race.phase).toBe("aborted");
    expect(game.getSnapshot().raceTelemetry?.closed).toBe(true);
    expect("finish" in game.getSnapshot().race).toBe(false);
    expect(finished).not.toHaveBeenCalled();
  });
  it("rejects red light without emitting raceStarted",()=>{
    const game=readyGame(),started=vi.fn();game.on("raceStarted",started);
    game.startTree("sportsman","race");
    game.input.keyUp("Space");game.input.keyUp("KeyS");
    for(let i=0;i<120&&game.getSnapshot().tree.phase==="countdown";i++)game.advance(STEP_MS);
    const state=game.getSnapshot();
    expect(state.raceHandoff).toMatchObject({phase:"invalid",reason:"falseStart",reactionMs:state.tree.reactionMs});
    expect(state.race).toEqual({phase:"invalid",trackId:"professional",distanceId:"quarter",reason:"falseStart",reactionMs:state.tree.reactionMs});
    expect(state.tree.reactionMs).toBeLessThan(0);
    expect(state.raceTelemetry).toBeNull();
    expect(started).not.toHaveBeenCalled();
    expect(state.status).toBe("paused");
  });
  it.each(["pause","visibility","frameDelay"] as const)("invalidates prelaunch on %s and never emits a start",reason=>{
    const game=readyGame(),started=vi.fn();game.on("raceStarted",started);
    game.startTree("pro","race");
    if(reason==="pause")game.pause();else if(reason==="visibility")game.discardFrameRemainder();else game.advance(101);
    expect(game.getSnapshot()).toMatchObject({status:"paused",raceHandoff:{phase:"invalid",reason,reactionMs:null},race:{phase:"invalid",reason,reactionMs:null}});
    expect(started).not.toHaveBeenCalled();
    expect(game.getClockStatus().pendingSteps).toBe(0);
    game.reset();expect(game.getSnapshot().raceHandoff.phase).toBe("idle");expect(game.getSnapshot().race.phase).toBe("idle");
  });
  it.each(["pause","visibility","frameDelay"] as const)("stops an active handoff on %s, retaining historical launch metadata",reason=>{
    const {game,start,started}=launchRace();
    if(reason==="pause")game.pause();else if(reason==="visibility")game.discardFrameRemainder();else game.advance(101);
    expect(game.getSnapshot()).toMatchObject({status:"paused",raceHandoff:{phase:"stopped",reason,start},race:{phase:"aborted",reason,start}});
    expect(game.getClockStatus().pendingSteps).toBe(0);
    expect(game.input.getSnapshot().held.throttle).toBe(false);
    expect(started).toHaveBeenCalledTimes(1);
  });
  it("clears handoff on reset, selection and save restore without awarding progress",()=>{
    const {game,progress}=launchRace();
    game.stopRacePreview();game.updateGarage(ownedGarage());
    expect(game.getSnapshot().raceHandoff.phase).toBe("idle");
    expect(game.getSnapshot().race.phase).toBe("idle");
    expect(game.getProgress()).toEqual(progress);
    const second=launchRace().game;second.reset();expect(second.getSnapshot().raceHandoff.phase).toBe("idle");expect(second.getSnapshot().race.phase).toBe("idle");expect(second.getSnapshot().raceTelemetry).toBeNull();
    const third=launchRace().game;third.restoreProgress(progress);expect(third.getSnapshot().raceHandoff.phase).toBe("idle");expect(third.getSnapshot().race.phase).toBe("idle");expect(third.getSnapshot().raceTelemetry).toBeNull();
  });
});

describe("R03 race distance configuration",()=>{
  it("selects before preparation without changing vehicle, powertrain or progress; validates ids",()=>{
    const game=createGameRuntime(),before=game.getSnapshot(),progress=game.getProgress();
    expect(before.raceDistanceId).toBe("quarter");
    expect(()=>game.configureRaceDistance("bad" as RaceDistanceId)).toThrow(RangeError);
    game.configureRaceDistance("half");
    expect(game.getSnapshot().raceDistanceId).toBe("half");
    expect(game.getSnapshot().vehicle).toBe(before.vehicle);
    expect(game.getSnapshot().powertrain).toBe(before.powertrain);
    expect(game.getProgress()).toEqual(progress);
    game.prepareBurnout();
    const prepared=game.getSnapshot();
    game.configureRaceDistance("mile");expect(game.getSnapshot()).toBe(prepared);
    game.skipBurnout();game.beginStaging();
    const staging=game.getSnapshot();
    game.configureRaceDistance("mile");expect(game.getSnapshot()).toBe(staging);
    game.pause();game.reset();
    expect(game.getSnapshot().raceDistanceId).toBe("half");
    game.selectVehicle("kairo-d300-ec-2026");
    expect(game.getSnapshot().raceDistanceId).toBe("half");
    game.configureRaceDistance("mile");
    expect(game.getSnapshot().raceDistanceId).toBe("mile");
    game.restoreProgress(progress);
    expect(game.getSnapshot().raceDistanceId).toBe("quarter");
  });
  it("locks selection during free-driving even if paused later",()=>{
    const game=createGameRuntime();
    game.start();
    const running=game.getSnapshot();
    game.configureRaceDistance("mile");expect(game.getSnapshot()).toBe(running);
    game.advance(STEP_MS);game.pause();
    const paused=game.getSnapshot();
    game.configureRaceDistance("half");expect(game.getSnapshot()).toBe(paused);
  });
});

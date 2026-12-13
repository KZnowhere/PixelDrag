import {describe,expect,it,vi} from "vitest";
import {createGameRuntime} from "./runtime";
import {STEP_MS} from "./clock";
import {canReady,stagingPosition} from "../domain/burnout/staging";
import {treeSchedules,type TreeMode} from "../domain/burnout/tree";
import {raceDistances,resolveTrack,type RaceSelection,type DistanceId} from "../domain/racing/tracks";
import {vehicleRegistry} from "../domain/vehicles/catalog";

// Same physical binary pedal approach as verified B06; no injection into runtime state.
function readyGame(selection?:RaceSelection){
  const game=createGameRuntime();
  if(selection)game.configureRace(selection);
  const advance=()=>game.advance(STEP_MS);
  game.prepareBurnout();game.skipBurnout();game.beginStaging();
  game.input.keyDown("Space");game.input.keyDown("KeyE");advance();game.input.keyUp("KeyE");
  for(let i=0;i<60;i++)advance();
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
  function launchRace(mode:TreeMode="pro"){
    const game=readyGame();
    const started=vi.fn();
    game.on("raceStarted",started);
    const progress=game.getProgress(),before=game.getSnapshot();
    game.startTree(mode,"race");
    expect(game.getSnapshot().raceHandoff.phase).toBe("awaitingLaunch");
    expect(game.getSnapshot().vehicle).toBe(before.vehicle);
    expect(game.getSnapshot().powertrain).toBe(before.powertrain);
    game.releasePractice();
    expect(game.getSnapshot().staging.phase).toBe("ready");
    for(let i=0;i<treeSchedules[mode].greenTick;i++)game.advance(STEP_MS);
    expect(game.getSnapshot().tree.phase).toBe("green");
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
    expect(later.vehicle.distanceM).toBeGreaterThan(start.vehicle.distanceM+1);
    expect(later.vehicle).not.toBe(start.vehicle);
    expect(start.vehicle.distanceM-start.startBeamM).toBe(start.distanceAfterBeamM);
    expect(started).toHaveBeenCalledTimes(1);
    expect(game.getProgress()).toEqual(progress);
    game.stopRacePreview();
    expect(game.getSnapshot()).toMatchObject({status:"paused",raceHandoff:{phase:"stopped",reason:"previewStopped",start}});
    game.start();game.advance(STEP_MS);
    expect(game.getSnapshot().tick).toBe(later.tick);
  });
  it("rejects red light without emitting raceStarted",()=>{
    const game=readyGame(),started=vi.fn();game.on("raceStarted",started);
    game.startTree("sportsman","race");
    game.input.keyUp("Space");game.input.keyUp("KeyS");
    for(let i=0;i<120&&game.getSnapshot().tree.phase==="countdown";i++)game.advance(STEP_MS);
    const state=game.getSnapshot();
    expect(state.raceHandoff).toMatchObject({phase:"invalid",reason:"falseStart",reactionMs:state.tree.reactionMs});
    expect(state.tree.reactionMs).toBeLessThan(0);
    expect(started).not.toHaveBeenCalled();
    expect(state.status).toBe("paused");
  });
  it.each(["pause","visibility","frameDelay"] as const)("invalidates prelaunch on %s and never emits a start",reason=>{
    const game=readyGame(),started=vi.fn();game.on("raceStarted",started);
    game.startTree("pro","race");
    if(reason==="pause")game.pause();else if(reason==="visibility")game.discardFrameRemainder();else game.advance(101);
    expect(game.getSnapshot()).toMatchObject({status:"paused",raceHandoff:{phase:"invalid",reason,reactionMs:null}});
    expect(started).not.toHaveBeenCalled();
    expect(game.getClockStatus().pendingSteps).toBe(0);
    game.reset();expect(game.getSnapshot().raceHandoff.phase).toBe("idle");
  });
  it.each(["pause","visibility","frameDelay"] as const)("stops an active handoff on %s, retaining historical launch metadata",reason=>{
    const {game,start,started}=launchRace();
    if(reason==="pause")game.pause();else if(reason==="visibility")game.discardFrameRemainder();else game.advance(101);
    expect(game.getSnapshot()).toMatchObject({status:"paused",raceHandoff:{phase:"stopped",reason,start}});
    expect(game.getClockStatus().pendingSteps).toBe(0);
    expect(game.input.getSnapshot().held.throttle).toBe(false);
    expect(started).toHaveBeenCalledTimes(1);
  });
  it("clears handoff on reset, selection and save restore without awarding progress",()=>{
    const {game,progress}=launchRace();
    game.stopRacePreview();game.selectVehicle("prototype-fwd");
    expect(game.getSnapshot().raceHandoff.phase).toBe("idle");
    expect(game.getProgress()).toEqual(progress);
    const second=launchRace().game;second.reset();expect(second.getSnapshot().raceHandoff.phase).toBe("idle");
    const third=launchRace().game;third.restoreProgress(progress);expect(third.getSnapshot().raceHandoff.phase).toBe("idle");
  });
});

describe("R08 full physical race regression",()=>{
  it.each(Object.keys(raceDistances) as DistanceId[])("completes a real %s run with the shared vehicle engine",distanceId=>{
    const game=readyGame({trackId:"professional",distanceId});
    const progress=game.getProgress(),finished=vi.fn(),started=vi.fn();
    game.on("raceFinished",finished);game.on("raceStarted",started);
    game.startTree("pro","race");
    expect(game.getSnapshot().race.phase).toBe("awaitingLaunch");
    for(let i=0;i<treeSchedules.pro.greenTick;i++)game.advance(STEP_MS);
    game.input.keyUp("Space");game.input.keyUp("KeyS");
    for(let i=0;i<300&&game.getSnapshot().tree.phase==="green";i++)game.advance(STEP_MS);
    const first=game.getSnapshot();
    expect(first.race.phase).toBe("racing");
    if(first.race.phase!=="racing")throw Error("No race");
    expect(first.race.run.start.vehicle).toBe(first.vehicle);
    expect(first.race.run.start.powertrain).toBe(first.powertrain);
    const engine=vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(first.selectedVehicleId));
    let shifting=false;
    // Driver feedback uses ordinary pedal and shift commands, not a velocity override.
    for(let i=0;i<10801&&game.getSnapshot().race.phase==="racing";i++){
      const {gearbox,engine:running}=game.getSnapshot().powertrain;
      if(shifting){
        if(gearbox.shiftRemainingS===0){game.input.keyUp("Space");game.input.keyDown("KeyW");shifting=false;}
      }else if(gearbox.gear<engine.transmission.forwardRatios.length&&running.rpm>=engine.engine.redlineRpm*.95&&gearbox.shiftRemainingS===0){
        game.input.keyUp("KeyW");game.input.keyDown("Space");game.input.keyDown("KeyE");
        game.advance(STEP_MS);game.input.keyUp("KeyE");shifting=true;continue;
      }
      game.advance(STEP_MS);
    }
    const end=game.getSnapshot();
    expect(end.race.phase).toBe("finished");
    if(end.race.phase!=="finished")throw Error("No finish");
    expect(end.race.result.etMs).toBeGreaterThan(0);
    expect(end.race.result.trapMps).toBeGreaterThan(0);
    expect(end.race.run.splits.at(-1)?.distanceM).toBe(raceDistances[distanceId]);
    expect(end.vehicle.distanceM-end.race.run.start.startBeamM).toBeGreaterThanOrEqual(raceDistances[distanceId]);
    expect(end.race.run.samples.length).toBeLessThanOrEqual(1802);
    expect(end.status).toBe("paused");
    expect(end.raceHandoff).toMatchObject({phase:"stopped",reason:"raceFinished"});
    expect(started).toHaveBeenCalledTimes(1);
    expect(finished).toHaveBeenCalledExactlyOnceWith(end.race.result);
    expect(game.getClockStatus().pendingSteps).toBe(0);
    expect(game.input.getSnapshot().held.throttle).toBe(false);
    expect(game.getProgress()).toEqual(progress);
    game.advance(1000);game.start();expect(game.getSnapshot()).toBe(end);
    game.reset();
    expect(game.getSnapshot().race.phase).toBe("idle");
    expect(game.getSnapshot().raceSelection.distanceId).toBe(distanceId);
  });
  it("locks the selected surface before burnout, applies ambient to both axles and engine, preserves selection on reset",()=>{
    const game=createGameRuntime();
    const progress=game.getProgress(),selection={trackId:"desert",distanceId:"mile"} as const;
    game.configureRace(selection);
    const state=game.getSnapshot(),road=resolveTrack(selection).definition.road;
    expect(state.vehicle.front.temperatureC).toBe(road.ambientC);
    expect(state.vehicle.rear.temperatureC).toBe(road.ambientC);
    expect(state.powertrain.engine.temperatureC).toBe(road.ambientC);
    game.prepareBurnout();
    const prepared=game.getSnapshot();
    game.configureRace({trackId:"street",distanceId:"quarter"});
    expect(game.getSnapshot()).toBe(prepared);
    game.reset();
    expect(game.getSnapshot().raceSelection).toEqual(selection);
    expect(game.getProgress()).toEqual(progress);
  });
  it("uses selected surface for actual dynamics rather than a cosmetic label",()=>{
    const a=createGameRuntime(),b=createGameRuntime();
    b.configureRace({trackId:"industrial",distanceId:"quarter"});
    for(const game of [a,b]){
      game.start();game.input.keyDown("Space");game.input.keyDown("KeyE");game.advance(STEP_MS);game.input.keyUp("KeyE");
      for(let i=0;i<60;i++)game.advance(STEP_MS);
      game.input.keyUp("Space");game.input.keyDown("KeyW");
      for(let i=0;i<240;i++)game.advance(STEP_MS);
    }
    expect(a.getSnapshot().vehicle.distanceM).not.toBeCloseTo(b.getSnapshot().vehicle.distanceM,2);
  });
  it("red light, aborted runs and practice do not emit raceFinished",()=>{
    const game=readyGame(),finish=vi.fn();game.on("raceFinished",finish);
    game.startTree("sportsman","race");game.input.keyUp("Space");game.input.keyUp("KeyS");
    for(let i=0;i<120&&game.getSnapshot().tree.phase==="countdown";i++)game.advance(STEP_MS);
    expect(game.getSnapshot().race).toMatchObject({phase:"invalid",reason:"falseStart"});
    expect(finish).not.toHaveBeenCalled();
    const interrupted=readyGame();interrupted.on("raceFinished",finish);interrupted.startTree("pro","race");interrupted.pause();
    expect(interrupted.getSnapshot().race).toMatchObject({phase:"invalid",reason:"pause"});
    expect(finish).not.toHaveBeenCalled();
    const practice=readyGame();practice.on("raceFinished",finish);practice.startTree("pro");
    for(let i=0;i<treeSchedules.pro.greenTick;i++)practice.advance(STEP_MS);
    practice.input.keyUp("Space");practice.input.keyUp("KeyS");
    for(let i=0;i<500;i++)practice.advance(STEP_MS);
    expect(practice.getSnapshot().race.phase).toBe("idle");
    expect(finish).not.toHaveBeenCalled();
  });
});

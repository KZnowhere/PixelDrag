import { recordFinish } from "../../domain/record";
import {describe,expect,it,vi} from "vitest";
import { ownedRuntime as createGameRuntime } from "../ownedRuntime.testSupport";
import {cancelMatch} from "./match";
import {RUNOFF_MAX_TICKS,runoffAtRest} from "../../domain/racing/runoff";
import {STEP_MS} from "../clock";
import {canReady,stagingPosition} from "../../domain/burnout/staging";
import {treeSchedules,type TreeMode} from "../../domain/burnout/tree";
import {vehicleRegistry} from "../../domain/vehicles/catalog";
import type {TrackId} from "../../domain/racing/tracks";
import {raceDistances,type RaceDistanceId} from "../../domain/racing/distances";
import {matchOutcome,isTerminalRace} from "../../domain/ai/matchResult";
import {isAnyRunoffActive} from "../../domain/racing/postRace";
function readyGame(distanceId:RaceDistanceId="quarter",trackId:TrackId="professional",vehicleId="kairo-d300-ec-2026",burnout=false){
  const game=createGameRuntime();
  game.selectVehicle(vehicleId);game.configureRaceDistance(distanceId);game.configureTrack(trackId);game.configureOpponent({difficulty:3,archetype:"diesel-truck",seed:42});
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
  for(let i=0;i<1500&&!game.getSnapshot().aiMatch?.ready&&game.getSnapshot().status==="running";i++)advance();
  expect(game.getSnapshot().aiMatch?.ready).toBe(true);
  expect(game.getSnapshot().staging.phase).toBe("ready");
  return game;
}

function drive(game:ReturnType<typeof createGameRuntime>,mode:TreeMode,early=false,stopAtVerdict=false){
  const tick=game.getSnapshot().tick;
  game.startTree(mode,"race");
  expect(game.getSnapshot().aiMatch?.treeStartTick).toBe(tick);
  if(!early)for(let i=0;i<treeSchedules[mode].greenTick;i++)game.advance(STEP_MS);
  game.input.keyUp("Space");game.input.keyUp("KeyS");
  let frozenPlayer:ReturnType<typeof game.getSnapshot>["vehicle"]|null=null;
  let finishedPlayer:ReturnType<typeof game.getSnapshot>["race"]|null=null;
  let frozenAi:ReturnType<typeof game.getSnapshot>["vehicle"]|null=null;
  let finishedAi:ReturnType<typeof game.getSnapshot>["race"]|null=null;
  let aiTelemetry:NonNullable<ReturnType<typeof game.getSnapshot>["aiMatch"]>["telemetry"]|undefined;
  let verdict:NonNullable<ReturnType<typeof game.getSnapshot>["aiMatch"]>["outcome"]=null;
  let aiMovedAfterFinish=false;
  const car=vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(game.getSnapshot().selectedVehicleId!));
  let shifting=false;
  for(let i=0;i<11200+RUNOFF_MAX_TICKS&&game.getSnapshot().status==="running";i++){
    const s=game.getSnapshot(),m=s.aiMatch!;
    if(s.race.phase==="finished"){
      finishedPlayer??=s.race;
      expect(s.race).toBe(finishedPlayer);
      expect(s.postRace).toMatchObject({resultsReady:m.phase!=="running"});
      if(s.postRace.phase==="complete"){
        frozenPlayer??=s.vehicle;expect(s.vehicle).toBe(frozenPlayer);
      }
    }else if(isTerminalRace(s.race)){frozenPlayer??=s.vehicle;expect(s.vehicle).toBe(frozenPlayer);}
    if(m.race.phase==="finished"){
      finishedAi??=m.race;
      if(aiTelemetry===undefined)aiTelemetry=m.telemetry;
      expect(m.race).toBe(finishedAi);expect(m.telemetry).toBe(aiTelemetry);
      if(m.launch.participant.vehicle.distanceM>m.race.finish.finishBeamM+1)aiMovedAfterFinish=true;
      if(m.postRace.phase==="complete"){
        frozenAi??=m.launch.participant.vehicle;expect(m.launch.participant.vehicle).toBe(frozenAi);
      }
    }else if(isTerminalRace(m.race)){frozenAi??=m.launch.participant.vehicle;expect(m.launch.participant.vehicle).toBe(frozenAi);}
    if(m.phase==="complete"){
      verdict??=m.outcome;expect(m.outcome).toBe(verdict);
      expect(isAnyRunoffActive(s.postRace,m.postRace)).toBe(true);
      if(stopAtVerdict)return s;
    }
    if(s.race.phase==="racing"){
      if(shifting){if(s.powertrain.gearbox.shiftRemainingS===0){game.input.keyUp("Space");game.input.keyDown("KeyW");shifting=false;}}
      else if(s.powertrain.gearbox.gear<car.transmission.forwardRatios.length&&s.powertrain.engine.rpm>=car.engine.redlineRpm*.95&&s.powertrain.gearbox.shiftRemainingS===0){
        game.input.keyUp("KeyW");game.input.keyDown("Space");game.input.keyDown("KeyE");game.advance(STEP_MS);game.input.keyUp("KeyE");shifting=true;continue;
      }
    }
    game.advance(STEP_MS);
  }
  const end=game.getSnapshot();
  if(end.aiMatch?.race.phase==="finished")expect(aiMovedAfterFinish).toBe(true);
  return end;
}
describe("AI07 shared clock head-to-head",()=>{
  it.each([["quarter","professional","pro"],["half","airport","sportsman"],["mile","desert","pro"]] as const)("finishes both lanes at %s / %s / %s",(distance,track,mode)=>{
    const game=readyGame(distance,track),progress=game.getProgress(),finished=vi.fn();
    game.on("raceFinished",finished);
    const end=drive(game,mode),m=end.aiMatch!;
    expect(end.status).toBe("paused");expect(m.phase).toBe("complete");
    expect(end.postRace).toMatchObject({phase:"complete",resultsReady:true,completionReason:"stopped"});
    expect(end.raceReceipt?.recordId).toBe(end.player!.progression!.raceHistory[0]?.id);
    expect(end.player!.ledger).toBeUndefined();
    expect(end.race.phase).toBe("finished");expect(m.race.phase).toBe("finished");
    if(end.race.phase!=="finished"||m.race.phase!=="finished")throw Error("Missing finish");
    expect(end.race.start.greenElapsedMs).toBeCloseTo(m.race.start.greenElapsedMs,8);
    expect(end.race.start.greenElapsedMs).toBeCloseTo((m.treeStartTick!+treeSchedules[mode].greenTick)*STEP_MS);
    expect(m.race.finish.distanceM).toBe(raceDistances[distance]);
    expect(m.race.finish.totalMs).toBeCloseTo(m.race.finish.reactionMs+m.race.finish.etMs);
    expect(m.outcome).toBe(matchOutcome(end.race,m.race));expect(m.outcome).not.toBe("noContest");
    expect(m.telemetry?.closed).toBe(true);expect(m.telemetry?.last.tick).toBe(m.race.finish.snapshotTick);
    expect(m.postRace).toMatchObject({phase:"complete",resultsReady:true,completionReason:"stopped"});
    const opponent=m.launch.participant.vehicle;
    expect(opponent.distanceM).toBeGreaterThan(m.race.finish.finishBeamM);
    expect(runoffAtRest(opponent.speedMps,opponent.front.omega,opponent.rear.omega)).toBe(true);
    expect(isAnyRunoffActive(end.postRace,m.postRace)).toBe(false);
    expect(m.telemetry?.samples.length).toBeLessThanOrEqual(1802);
    expect(end.raceTelemetry?.closed).toBe(true);
    expect(end.vehicle.distanceM).toBeGreaterThan(end.race.finish.finishBeamM);
    expect(runoffAtRest(end.vehicle.speedMps,end.vehicle.front.omega,end.vehicle.rear.omega)).toBe(true);
    expect(finished).toHaveBeenCalledTimes(1);
    const records=end.player!.progression!.raceHistory;
    expect(records).toHaveLength(1);
    expect(game.getProgress()).toEqual({...progress,player:recordFinish(progress.player!,records[0],m.outcome)});
    game.advance(STEP_MS*4);expect(game.getSnapshot()).toBe(end);
    game.reset();expect(game.getSnapshot().aiMatch).toBeNull();
  },30000);
  it("preserves a decided result if the player interrupts ongoing runoff",()=>{
    const game=readyGame(),before=drive(game,"pro",false,true),m=before.aiMatch!;
    expect(m.phase).toBe("complete");
    expect(isAnyRunoffActive(before.postRace,m.postRace)).toBe(true);
    const interrupted=cancelMatch(m,"pause");
    expect(interrupted.outcome).toBe(m.outcome);expect(interrupted.race).toBe(m.race);
    game.pause();
    const end=game.getSnapshot();
    expect(end.status).toBe("paused");
    expect(end.aiMatch?.phase).toBe("complete");expect(end.aiMatch?.outcome).toBe(m.outcome);
    expect(end.race).toBe(before.race);expect(end.aiMatch?.race).toBe(m.race);
    expect(end.aiMatch?.telemetry).toBe(m.telemetry);
    expect(isAnyRunoffActive(end.postRace,end.aiMatch?.postRace)).toBe(false);
    game.advance(STEP_MS);expect(game.getSnapshot()).toBe(end);
  },30000);
  it("allows opponent to finish after actual player red light",()=>{
    const game=readyGame(),end=drive(game,"sportsman",true);
    expect(end.race).toMatchObject({phase:"invalid",reason:"falseStart"});
    expect(end.aiMatch).toMatchObject({phase:"complete",outcome:"opponent",race:{phase:"finished"}});
    expect(end.raceTelemetry).toBeNull();
    expect(end.status).toBe("paused");
    expect(end.aiMatch?.postRace).toMatchObject({phase:"complete",completionReason:"stopped"});
  },30000);
  it.each(["pause","visibility","frameDelay"] as const)("cancels both lanes on %s",reason=>{
    const game=readyGame();game.startTree("pro","race");
    if(reason==="pause")game.pause();else if(reason==="visibility")game.discardFrameRemainder();else game.advance(101);
    const s=game.getSnapshot();
    expect(s.aiMatch).toMatchObject({phase:"cancelled",outcome:"noContest",reason,race:{phase:"invalid"}});
    expect(s.race).toMatchObject({phase:"invalid",reason});
    expect(s.status).toBe("paused");game.advance(STEP_MS);expect(game.getSnapshot()).toBe(s);
  });
  it("locks selection and leaves solo practice independent",()=>{
    const game=readyGame(),before=game.getSnapshot();
    game.configureOpponent(null);expect(game.getSnapshot()).toBe(before);
    game.startTree("pro","practice");expect(game.getSnapshot().aiMatch?.phase).toBe("preparing");
    expect(game.getSnapshot().race.phase).toBe("idle");
    game.reset();game.configureOpponent({difficulty:1,seed:0});game.configureTrack("airport");expect(game.getSnapshot().aiMatch).toBeNull();
  });
});

describe("AI08 match fairness boundaries",()=>{
  it("produces identical lane state under different permitted frame grouping",()=>{
    const a=readyGame(),b=readyGame();
    a.startTree("pro","race");b.startTree("pro","race");
    for(let i=0;i<54;i++)a.advance(STEP_MS);
    for(let i=0;i<18;i++)b.advance(STEP_MS*3);
    expect(a.getSnapshot()).toEqual(b.getSnapshot());
    for(const game of [a,b]){game.input.keyUp("Space");game.input.keyUp("KeyS");}
    for(let i=0;i<180;i++)a.advance(STEP_MS);
    for(let i=0;i<60;i++)b.advance(STEP_MS*3);
    expect(a.getSnapshot()).toEqual(b.getSnapshot());
  });
  it("compares actual crossing time rather than ET and treats simultaneous finish as tie",()=>{
    const end=drive(readyGame(),"pro");
    if(end.race.phase!=="finished"||end.aiMatch?.race.phase!=="finished")throw Error("Missing physical results");
    const player=end.race,other=end.aiMatch.race;
    expect(matchOutcome(player,player)).toBe("tie");
    const slower={...other,finish:{...other.finish,etMs:player.finish.etMs-100,crossingElapsedMs:player.finish.crossingElapsedMs+100}};
    // Synthetic comparator-only edge case; never injected into gameplay.
    expect(matchOutcome(player,slower)).toBe("player");
    expect(matchOutcome(slower,player)).toBe("opponent");
    expect(matchOutcome(player,{...other,start:{...other.start,greenElapsedMs:other.start.greenElapsedMs+100}})).toBe("noContest");
  },30000);
  it("cancels the match even after the player's lane is terminal",()=>{
    const game=readyGame(),progress=game.getProgress();game.startTree("sportsman","race");
    game.input.keyUp("Space");game.input.keyUp("KeyS");
    for(let i=0;i<1500&&game.getSnapshot().race.phase!=="invalid";i++)game.advance(STEP_MS);
    const before=game.getSnapshot();
    expect(before.race.phase).toBe("invalid");
    expect(before.aiMatch?.phase).toBe("running");
    game.pause();
    expect(game.getSnapshot().aiMatch).toMatchObject({phase:"cancelled",outcome:"noContest"});
    expect(game.getProgress()).toEqual(progress);
  });
});

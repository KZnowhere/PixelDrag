import {describe,expect,it} from "vitest";
import {createGameRuntime} from "./runtime";
import {STEP_MS} from "./clock";
import {canReady,stagingPosition} from "../domain/burnout/staging";
import {treeSchedules,type TreeMode} from "../domain/burnout/tree";

// Same physical binary pedal approach as verified B06; no injection into runtime state.
function readyGame(){
  const game=createGameRuntime();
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

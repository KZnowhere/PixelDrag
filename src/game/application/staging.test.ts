import { builds, ownedGarage } from "./ownedRuntime.testSupport";
import {describe,expect,it} from "vitest";
import { ownedRuntime as createGameRuntime } from "./ownedRuntime.testSupport";
import {STEP_MS} from "./clock";
import {canReady,stagingPosition} from "../domain/burnout/staging";
describe("B06 shared runtime",()=>{
  it.each(builds)("keeps exact burnout snapshot through staging entry for %s", configuration=>{
    const game=createGameRuntime();game.updateGarage(ownedGarage(configuration));game.prepareBurnout();game.beginBurnout();
    game.input.keyDown("KeyW");game.advance(STEP_MS*3);game.finishBurnout();
    const before=game.getSnapshot(),progress=game.getProgress();
    game.beginStaging();
    expect(game.getSnapshot()).toMatchObject({status:"running",staging:{phase:"approach",originM:before.vehicle.distanceM}});
    expect(game.getSnapshot().vehicle).toBe(before.vehicle);
    expect(game.getSnapshot().powertrain).toBe(before.powertrain);
    expect(game.getProgress()).toEqual(progress);
    game.advance(1000);
    expect(game.getClockStatus().pendingSteps).toBeGreaterThan(0);
    game.discardFrameRemainder();
    expect(game.getSnapshot()).toMatchObject({status:"paused",staging:{phase:"cancelled",reason:"visibility"}});
    expect(game.getClockStatus().pendingSteps).toBe(0);
  });
  it("rejects staging before burnout and premature release, resets only transient state",()=>{
    const game=createGameRuntime(),before=game.getSnapshot();
    game.beginStaging();expect(game.getSnapshot()).toBe(before);
    game.prepareBurnout();game.skipBurnout();game.beginStaging();game.releasePractice();game.armStaging();
    expect(game.getSnapshot().staging.phase).toBe("approach");
    game.pause();expect(game.getSnapshot().staging.phase).toBe("cancelled");
    game.reset();expect(game.getSnapshot().staging.phase).toBe("idle");
  });
});

describe("B06 real driving sequence",()=>{
  it("creeps into the stage zone, arms two-step and completes a physical practice launch",()=>{
    const game=createGameRuntime();
    const advance=()=>game.advance(STEP_MS);
    game.prepareBurnout();game.skipBurnout();game.beginStaging();
    game.input.keyDown("Space");game.input.keyDown("KeyE");advance();game.input.keyUp("KeyE");
    for(let i=0;i<60;i++)advance();
    // Feedback controller drives ordinary binary pedals; no mutation of simulation state.
    for(let i=0;i<1500;i++){
      const state=game.getSnapshot(),offset=stagingPosition(state.staging,state.vehicle.distanceM);
      if(canReady(state.staging,state.vehicle,state.powertrain))break;
      if(state.staging.phase==="cancelled")break;
      if(offset>=.64 || state.vehicle.speedMps>.35){
        game.input.keyUp("KeyW");game.input.keyDown("Space");game.input.keyDown("KeyS");
      }else{
        game.input.keyUp("KeyS");game.input.keyUp("Space");game.input.keyDown("KeyW");
      }
      advance();
    }
    const staged=game.getSnapshot();
    expect(staged.staging.phase).toBe("staged");
    expect(canReady(staged.staging,staged.vehicle,staged.powertrain)).toBe(true);
    game.input.keyUp("KeyW");game.input.keyDown("Space");game.input.keyDown("KeyS");
    game.configureLaunch(true,3000);game.armStaging();
    expect(game.getSnapshot().staging.phase).toBe("ready");
    game.input.keyDown("KeyW");
    for(let i=0;i<90;i++)advance();
    const ready=game.getSnapshot();
    expect(ready.staging.phase).toBe("ready");
    expect(ready.powertrain.engine.rpm).toBeGreaterThan(2000);
    expect(ready.powertrain.engine.rpm).toBeLessThan(3300);
    game.releasePractice();
    expect(game.getSnapshot().staging.phase).toBe("launched");
    expect(game.getSnapshot().vehicle).toBe(ready.vehicle);
    game.input.keyUp("Space");game.input.keyUp("KeyS");
    for(let i=0;i<180;i++)advance();
    const end=game.getSnapshot();
    expect(end.staging).toMatchObject({phase:"completed",launchTicks:180});
    expect(end.status).toBe("paused");
    expect(end.vehicle.distanceM).toBeGreaterThan(ready.vehicle.distanceM+1);
    expect(end.vehicle.speedMps).toBeGreaterThan(0);
  });
});

import {describe,expect,it} from "vitest";
import {createGameRuntime} from "./runtime";
import {STEP_MS} from "./clock";
describe("B06 shared runtime",()=>{
  it.each(["prototype-fwd","prototype-rwd","prototype-awd-diesel"])("keeps exact burnout snapshot through staging entry for %s",id=>{
    const game=createGameRuntime();game.selectVehicle(id);game.prepareBurnout();game.beginBurnout();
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

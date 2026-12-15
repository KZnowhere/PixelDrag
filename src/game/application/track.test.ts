import {describe,expect,it} from "vitest";
import { ownedRuntime as createGameRuntime } from "./ownedRuntime.testSupport";
import {STEP_MS} from "./clock";
import {resolveTrack,tracks,type TrackId} from "../domain/racing/tracks";
import {vehicleRegistry} from "../domain/vehicles/catalog";
import {stockPhysics,stepVehicle} from "../domain/physics/vehicle";
import {burnoutDriverInput} from "../domain/burnout/drivePolicy";

describe("R04 runtime surface configuration",()=>{
  it.each(tracks.map(t=>t.id))("initializes %s and uses the actual selected road on every burnout tick",id=>{
    const game=createGameRuntime(),progress=game.getProgress();
    game.configureTrack(id);
    const road=resolveTrack(id).road,state=game.getSnapshot();
    expect(state.trackId).toBe(id);
    expect(state.vehicle.front.temperatureC).toBe(road.ambientC);
    expect(state.vehicle.rear.temperatureC).toBe(road.ambientC);
    expect(state.powertrain.engine.temperatureC).toBe(road.ambientC);
    game.prepareBurnout();game.beginBurnout();game.input.keyDown("KeyW");
    const before=game.getSnapshot();
    const car=vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(before.selectedVehicleId!));
    const expected=stepVehicle(stockPhysics(car),before.vehicle,before.powertrain,
      burnoutDriverInput(car.drive,{throttle:1,brake:0,clutch:0,shifts:[],automatic:false}),road,STEP_MS/1000);
    game.advance(STEP_MS);
    expect(game.getSnapshot().vehicle).toEqual(expected.vehicle);
    expect(game.getSnapshot().powertrain).toEqual(expected.powertrain);
    game.finishBurnout();const finished=game.getSnapshot();
    game.beginStaging();expect(game.getSnapshot().vehicle).toBe(finished.vehicle);
    expect(game.getSnapshot().powertrain).toBe(finished.powertrain);
    const staging=game.getSnapshot();
    const next=stepVehicle(stockPhysics(car),staging.vehicle,staging.powertrain,{throttle:0,brake:0,clutch:0,shifts:[],automatic:false},road,STEP_MS/1000);
    game.advance(STEP_MS);
    expect(game.getSnapshot().vehicle).toEqual(next.vehicle);
    expect(game.getSnapshot().powertrain).toEqual(next.powertrain);
    expect(game.getProgress()).toEqual(progress);
  });
  it("validates ids, locks after preparation, retains track and distance on reset or vehicle selection, and restores defaults on save restore",()=>{
    const game=createGameRuntime(),progress=game.getProgress();
    expect(()=>game.configureTrack("bad" as TrackId)).toThrow(RangeError);
    game.configureRaceDistance("mile");game.configureTrack("desert");
    const before=game.getSnapshot();game.configureTrack("desert");expect(game.getSnapshot()).toBe(before);
    game.prepareBurnout();const prepared=game.getSnapshot();
    game.configureTrack("airport");expect(game.getSnapshot()).toBe(prepared);
    game.skipBurnout();game.beginStaging();const staged=game.getSnapshot();
    game.configureTrack("street");expect(game.getSnapshot()).toBe(staged);
    game.pause();game.reset();expect(game.getSnapshot()).toMatchObject({trackId:"desert",raceDistanceId:"mile"});
    game.selectVehicle("kairo-d300-ec-2026");expect(game.getSnapshot()).toMatchObject({trackId:"desert",raceDistanceId:"mile"});
    expect(game.getSnapshot().vehicle.front.temperatureC).toBe(38);
    game.restoreProgress(progress);expect(game.getSnapshot()).toMatchObject({trackId:"professional",raceDistanceId:"quarter"});
    expect(game.getProgress()).toEqual(progress);
  });
  it("changes physical motion for identical pedal inputs and locks track after free-drive tick",()=>{
    const a=createGameRuntime(),b=createGameRuntime();
    b.configureTrack("industrial");
    for(const game of [a,b]){
      game.start();game.input.keyDown("Space");game.input.keyDown("KeyE");game.advance(STEP_MS);game.input.keyUp("KeyE");
      for(let i=0;i<60;i++)game.advance(STEP_MS);
      game.input.keyUp("Space");game.input.keyDown("KeyW");
      for(let i=0;i<240;i++)game.advance(STEP_MS);
      game.pause();const stopped=game.getSnapshot();game.configureTrack("airport");expect(game.getSnapshot()).toBe(stopped);
    }
    expect(a.getSnapshot().vehicle.distanceM).not.toBeCloseTo(b.getSnapshot().vehicle.distanceM,2);
  });
});

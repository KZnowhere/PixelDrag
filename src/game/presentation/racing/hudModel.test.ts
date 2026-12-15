import {ownedRuntime} from "../../application/ownedRuntime.testSupport";
import {describe,expect,it} from "vitest";
import {initialGameState,createGameRuntime,type GameState} from "../../application/runtime";
import {STEP_MS} from "../../application/clock";
import {vehicleRegistry} from "../../domain/vehicles/catalog";
import {raceDistances} from "../../domain/racing/distances";
import {racingHud} from "./hudModel";
const held=createGameRuntime().input.getSnapshot().held;
const state=initialGameState("kairo-d300-ec-2026");
const car=vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(state.selectedVehicleId!));
const fixture=(rpm:number,gear:number,remaining=0,missed=false):GameState=>({...state,status:"running",
  powertrain:{...state.powertrain,engine:{...state.powertrain.engine,rpm},gearbox:{gear,shiftRemainingS:remaining,missed}}});
describe("R06 racing HUD projection",()=>{
  it("initializes from actual selected vehicle and track; no invented race timing",()=>{
    const hud=racingHud(initialGameState("kairo-d300-ec-2026","mile","desert"),held);
    expect(hud.trackName).toBe("Desert Runway");
    expect(hud.distanceM).toBe(raceDistances.mile);
    expect(hud.remainingM).toBe(raceDistances.mile);
    expect(hud.speedKmh).toBe(0);expect(hud.gear).toBe("N");
    expect(hud.front.temperatureC).toBe(38);expect(hud.rear.temperatureC).toBe(38);
    expect(hud.etMs).toBeNull();expect(hud.rtMs).toBeNull();expect(hud.latestSplit).toBeNull();
    expect(hud.canStartTree).toBe(false);
  });
  it("uses selected engine limits; warns only with an available higher gear and no active shift",()=>{
    expect(racingHud(fixture(car.engine.redlineRpm*.94,1),held).shiftWarning).toBe(false);
    expect(racingHud(fixture(car.engine.redlineRpm,1),held).shiftWarning).toBe(true);
    expect(racingHud(fixture(car.engine.redlineRpm,car.transmission.forwardRatios.length),held).shiftWarning).toBe(false);
    expect(racingHud(fixture(car.engine.redlineRpm,0),held).shiftWarning).toBe(false);
    expect(racingHud(fixture(car.engine.redlineRpm,1,.1),held)).toMatchObject({shiftWarning:false,shifting:true});
    expect(racingHud(fixture(car.engine.redlineRpm,1,0,true),held).missedShift).toBe(true);
  });
  it("converts SI speed and boost, distinguishes current pedal commands from engine response",()=>{
    const s={...state,vehicle:{...state.vehicle,speedMps:30},powertrain:{...state.powertrain,engine:{...state.powertrain.engine,boostPa:125000,throttle:.25}}};
    expect(racingHud(s,{...held,throttle:true,clutch:true})).toMatchObject({speedKmh:108,boostKpa:125,actualThrottle:.25,pedals:{throttle:1,brake:0,clutch:1}});
    expect(racingHud(fixture(1000,-1),held).gear).toBe("R");
  });
  it("only estimates forward wheelspin on driven axles, not braking or undriven slip",()=>{
    const v={...state.vehicle,speedMps:5,front:{...state.vehicle.front,slip:.5},rear:{...state.vehicle.rear,slip:-.5}};
    expect(racingHud({...state,vehicle:v},held).wheelspin).toBe(false);
    expect(racingHud({...state,vehicle:{...v,rear:{...v.rear,slip:.2}}},held).wheelspin).toBe(true);
  });
  it("displays false-start RT without fabricating ET",()=>{
    expect(racingHud({...state,race:{phase:"invalid",distanceId:"quarter",trackId:"professional",reason:"falseStart",reactionMs:-70}},held))
      .toMatchObject({rtMs:-70,etMs:null,progressM:0,phase:"invalid"});
  });
  it("tracks real runtime input aggregation and clearing without mutating simulation",()=>{
    const game=ownedRuntime();game.start();
    game.input.press("pointer:1","throttle");game.input.press("key:Space","clutch");
    const before=game.getSnapshot(),hud=racingHud(before,game.input.getSnapshot().held);
    expect(hud.pedals).toEqual({throttle:1,brake:0,clutch:1});
    expect(game.getSnapshot()).toBe(before);
    game.advance(STEP_MS);game.pause();
    expect(racingHud(game.getSnapshot(),game.input.getSnapshot().held).pedals).toEqual({throttle:0,brake:0,clutch:0});
  });
});

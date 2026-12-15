import { it, expect } from "vitest";
import { createCatalogAvailability } from "../domain/vehicles/availability";
import { ownedRuntime as createGameRuntime } from "./ownedRuntime.testSupport";
import { RUNOFF_MAX_TICKS, runoffAtRest } from "../domain/racing/runoff";
import { canReady } from "../domain/burnout/staging";
import { vehicleRegistry } from "../domain/vehicles/catalog";

it("amateur shifts a manual with automatic clutch while expert must press it",()=>{
 const trial=(autoClutch:boolean)=>{
  const r=createGameRuntime();
  r.setAssists({automatic:false,stage:false,autoClutch});r.start();r.input.keyDown("KeyE");r.advance(1000/60);
  return r.getSnapshot().powertrain.gearbox;
 };
 expect(trial(true).gear).toBe(1);
 expect(trial(false).missed).toBe(true);
});
it("shares the auxiliary control between a captured touch and keyboard without releasing gas",()=>{
 const input=createGameRuntime().input;
 input.press("pedal","throttle");input.auxiliary("finger");input.keyDown("ShiftLeft");input.release("finger");
 expect(input.getSnapshot().auxiliary).toBe(true);input.keyUp("ShiftLeft");expect(input.getSnapshot().auxiliary).toBeFalsy();
 expect(input.consumeFrame().throttle).toBe(1);input.auxiliary("finger");input.clear();expect(input.getSnapshot().auxiliary).toBeFalsy();
});
it("runs the installed line lock only while its own input is held",async()=>{
 const {acquire,stock,toggle,parts}=await import("../domain/store");
 const {emptyProgression}=await import("../domain/progression");
 const item=parts.find(v=>v.id==="lock")!;
 const g=stock(acquire(emptyProgression(),"one","kairo-d300-ec-2026"),item,1);
 const r=createGameRuntime();
 r.updateGarage(toggle(g,g.vehicles[0],item));
 r.prepareBurnout();r.beginBurnout();r.input.auxiliary("finger");r.input.press("c","clutch");r.input.press("up","shiftUp");
 r.advance(1000/60);r.input.release("c");r.input.press("gas","throttle");
 for(let i=0;i<150;i++)r.advance(1000/60);
 const before=r.getSnapshot().vehicle;
 expect(before.rear.temperatureC).toBeGreaterThan(before.front.temperatureC);
 expect(before.front.omega).toBe(0);
 r.input.release("finger");
 for(let i=0;i<50;i++)r.advance(1000/60);
 expect(r.getSnapshot().vehicle.front.omega).toBeGreaterThan(0);
});
for (const v of vehicleRegistry.listVehicles())
  it("stages through the real pedals and runs " + v.name, () => {
    const r = createGameRuntime(console.error, "retain", createCatalogAvailability([v.id]));
    r.selectVehicle(v.id);
    r.setAssists({ stage: true, automatic: true });
    r.prepareBurnout();
    r.skipBurnout();
    r.beginStaging();
    const advance = () => r.advance(1000 / 60);
    for (let i = 0; i < 1700; i++) {
      const s = r.getSnapshot();
      if (canReady(s.staging, s.vehicle, s.powertrain)) break;
      advance();
    }
    r.armStaging();
    expect(r.getSnapshot().staging.phase).toBe("ready");
    r.startTree("pro", "race");
    for (let i = 0; i < 57; i++) advance();
    expect(r.getSnapshot().tree.phase).toBe("green");
    r.input.keyDown("KeyW");
    let finishEvents = 0;
    const phases: string[] = [];
    r.on("raceFinished", () => { finishEvents++; });
    r.on("postRaceChanged", ({current}) => { phases.push(current.phase); });
    for (let i = 0; i < 5000 && r.getSnapshot().status === "running" &&
      r.getSnapshot().race.phase !== "finished"; i++) advance();
    const crossing = r.getSnapshot();
    if (crossing.race.phase !== "finished") throw Error("No finish");
    expect(crossing.status).toBe("running");
    expect(crossing.raceReceipt).toEqual({playerId:crossing.player!.id,recordId:crossing.player!.progression!.raceHistory[0].id});
    expect(crossing.postRace).toMatchObject({phase:"finishCrossed",resultsReady:true,finishTick:crossing.tick});
    expect(crossing.vehicle.distanceM).toBeGreaterThanOrEqual(crossing.race.finish.finishBeamM);
    expect(crossing.vehicle.speedMps).toBeGreaterThan(0);
    expect(crossing.raceTelemetry?.closed).toBe(true);
    // Held controls must not drive a finished race or mutate its result.
    r.input.keyDown("KeyW");
    advance();
    const coast = r.getSnapshot();
    expect(coast.vehicle.distanceM).toBeGreaterThan(crossing.vehicle.distanceM);
    expect(coast.vehicle.speedMps).toBeGreaterThan(0);
    expect(coast.race).toBe(crossing.race);
    expect(coast.postRace).toMatchObject({phase:"cinematic",resultsReady:true});
    expect(coast.raceTelemetry).toBe(crossing.raceTelemetry);
    expect(r.getPedals().throttle).toBe(0);
    for (let i = 1; i <= RUNOFF_MAX_TICKS && r.getSnapshot().status === "running"; i++) {
      advance();
      const s = r.getSnapshot();
      expect(s.vehicle.speedMps).toBeGreaterThanOrEqual(0);
      expect(s.race).toBe(crossing.race);
    }
    const stopped = r.getSnapshot();
    expect(stopped.status).toBe("paused");
    expect(stopped.postRace).toMatchObject({phase:"complete",resultsReady:true,completionReason:"stopped"});
    expect(runoffAtRest(stopped.vehicle.speedMps, stopped.vehicle.front.omega, stopped.vehicle.rear.omega)).toBe(true);
    expect([...new Set(phases)]).toEqual(["finishCrossed","cinematic","deceleration","complete"]);
    expect(stopped.race).toBe(crossing.race);
    expect(stopped.raceTelemetry).toBe(crossing.raceTelemetry);
    expect(stopped.tick).toBeGreaterThan(crossing.tick + 30);
    expect(finishEvents).toBe(1);
    advance();
    expect(r.getSnapshot()).toBe(stopped);
    r.reset();
    expect(r.getSnapshot().race.phase).toBe("idle");
    expect(r.getSnapshot().postRace).toEqual({phase:"idle"});
    expect(r.getSnapshot().raceReceipt).toBeNull();
  });

import { it, expect } from "vitest";
import { createCatalogAvailability } from "../domain/vehicles/availability";
import { createGameRuntime } from "./runtime";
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
 const g=stock(acquire(emptyProgression(),"one","prototype-rwd"),item,1);
 const r=createGameRuntime();
 r.createPlayer("123e4567-e89b-42d3-a456-426614174000","Rin");r.updateGarage(toggle(g,g.vehicles[0],item));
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
    const r = createGameRuntime(console.error, "retain", createCatalogAvailability([v.id], true));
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
    for (let i = 0; i < 5000 && r.getSnapshot().status === "running"; i++) advance();
    expect(r.getSnapshot().race.phase).toBe("finished");
  });

import { it, expect } from "vitest";
import { createGameRuntime } from "./runtime";
import { canReady } from "../domain/burnout/staging";
import { vehicleRegistry } from "../domain/vehicles/catalog";

for (const v of vehicleRegistry.listVehicles())
  it("stages through the real pedals and runs " + v.name, () => {
    const r = createGameRuntime();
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

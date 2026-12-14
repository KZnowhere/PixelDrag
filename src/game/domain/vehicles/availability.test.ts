import { describe, expect, it } from "vitest";
import { vehicleRegistry } from "./catalog";
import { assertNewOwnership, fixtureCatalog, productionCatalog } from "./availability";
import { acquire } from "../store";
import { emptyProgression, parseProgression } from "../progression";
import { createGameRuntime } from "../../application/runtime";

describe("VC02 production availability and legacy resolution", () => {
  it("excludes all prototype cars while preserving validated resolver definitions", () => {
    expect(productionCatalog.listVehicles()).toEqual([]);
    expect(fixtureCatalog.listVehicles()).toHaveLength(11);
    for (const car of fixtureCatalog.listVehicles()) {
      expect(productionCatalog.has(car.id)).toBe(false);
      expect(() => productionCatalog.require(car.id)).toThrow("unavailable");
      expect(vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(car.id)).chassis.id).toBe(car.id);
      expect(() => acquire(emptyProgression(), "owned", car.id, productionCatalog)).toThrow("unavailable");
    }
  });
  it("retains a legacy save and rejects only new ownership", () => {
    const saved = parseProgression(acquire(emptyProgression(), "old-car", "prototype-rwd", fixtureCatalog));
    expect(parseProgression(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    expect(() => assertNewOwnership(saved, saved, productionCatalog)).not.toThrow();
    expect(() => assertNewOwnership(emptyProgression(), saved, productionCatalog)).toThrow("unavailable");
    const added = acquire(saved, "new-car", "prototype-fwd", fixtureCatalog);
    expect(() => assertNewOwnership(saved, added, productionCatalog)).toThrow("unavailable");
  });
  it("never starts simulation, burnout or an opponent with zero released cars", () => {
    const runtime = createGameRuntime(console.error, "retain", productionCatalog);
    runtime.start();
    runtime.prepareBurnout();
    runtime.beginBurnout();
    runtime.skipBurnout();
    runtime.beginStaging();
    runtime.startTree("pro", "race");
    runtime.advance(1000);
    expect(runtime.getSnapshot().status).toBe("paused");
    expect(runtime.getSnapshot().selectedVehicleId).toBeNull();
    expect(runtime.getSetupOrNull()).toBeNull();
    expect(runtime.getSnapshot().powertrain.engine.rpm).toBe(0);
    expect(runtime.getSnapshot().tick).toBe(0);
    expect(() => runtime.selectVehicle("prototype-fwd")).toThrow("unavailable");
    expect(() => runtime.configureOpponent({ seed: 42, difficulty: 1 })).toThrow("unavailable");
    expect(runtime.getSnapshot().aiMatch).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { packageVehicleRegistry } from "./catalog";
import { retiredPrototypeIds } from "./retiredIds";
import { assertNewOwnership, createCatalogAvailability, playableCatalog, productionCatalog } from "./availability";
import { acquire } from "../store";
import { emptyProgression, parseProgression } from "../progression";
import { createGameRuntime } from "../../application/runtime";

const empty = createCatalogAvailability([]);

describe("VC02 production availability and legacy resolution", () => {
  it("uses the identical released catalog in tests and normal builds", () => {
    expect(playableCatalog).toBe(productionCatalog);
    expect(empty.listVehicles()).toEqual([]);
    for (const id of retiredPrototypeIds) {
      expect(productionCatalog.has(id)).toBe(false);
      expect(() => packageVehicleRegistry.getVehicle(id)).toThrow();
      expect(() => acquire(emptyProgression(), "owned", id)).toThrow("unavailable");
    }
  });
  it("retains a legacy save and rejects new ownership", () => {
    const configuration = {vehicleId:"prototype-rwd",engineId:"petrol-i6-turbo",transmissionId:"manual-6-sport"};
    const saved = parseProgression({...emptyProgression(),vehicles:[{id:"old-car",configuration}],activeVehicleId:"old-car"});
    expect(parseProgression(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    expect(() => assertNewOwnership(saved, saved, empty)).not.toThrow();
    expect(() => assertNewOwnership(emptyProgression(), saved, empty)).toThrow("unavailable");
    const added = {...saved,vehicles:[...saved.vehicles,{id:"new-car",configuration:{...configuration,vehicleId:"prototype-fwd"}}]};
    expect(() => assertNewOwnership(saved, added, empty)).toThrow("unavailable");
  });
  it("never starts simulation, burnout or an opponent with zero released cars", () => {
    const runtime = createGameRuntime(console.error, "retain", empty);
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
    expect(() => runtime.selectVehicle("kairo-d300-ec-2026")).toThrow("unavailable");
    expect(() => runtime.configureOpponent({ seed: 42, difficulty: 1 })).toThrow("unavailable");
    expect(runtime.getSnapshot().aiMatch).toBeNull();
  });
});

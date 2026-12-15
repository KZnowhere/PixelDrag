import { describe, expect, it } from "vitest";
import { createGameRuntime, initialGameState, reduceGameState } from "./runtime";
import { createCatalogAvailability, productionCatalog } from "../domain/vehicles/availability";
import { emptyProgression, parseProgression } from "../domain/progression";
import { acquire } from "../domain/store";
import { createPlayerProfile } from "../domain/player";

const playerId = "123e4567-e89b-42d3-a456-426614174000";
const legacy = parseProgression({...emptyProgression(),vehicles:[{id:"old-car",configuration:{
  vehicleId:"prototype-rwd",engineId:"petrol-i6-turbo",transmissionId:"manual-6-sport"}}],activeVehicleId:"old-car"});
const selected = "kairo-d300-ec-2026";
const simulatedRelease = productionCatalog;
const runtime = (availability = createCatalogAvailability([])) => createGameRuntime(console.error, "retain", availability);

describe("VC05 empty and owned vehicle runtime", () => {
  it("does not resolve or start a vehicle in an empty catalog", () => {
    const r = runtime();
    expect(r.getSnapshot().selectedVehicleId).toBeNull();
    expect(r.getSetupOrNull()).toBeNull();
    expect(() => r.getSetup()).toThrow("No available vehicle");
    expect(r.getSnapshot().powertrain.engine.rpm).toBe(0);
    r.configureLaunch(true, 3000);
    r.armStaging();
    r.releasePractice();
    r.prepareBurnout();
    r.beginBurnout();
    r.beginStaging();
    r.start();
    r.advance(1000);
    r.configureTrack("desert");
    r.reset();
    expect(r.getSnapshot()).toMatchObject({ status: "paused", tick: 0, selectedVehicleId: null });
    expect(r.getSetupOrNull()).toBeNull();
    expect(reduceGameState(initialGameState(null), "start").status).toBe("paused");
  });

  it("restores a legacy-only profile without choosing a prototype or changing ownership", () => {
    const r = runtime();
    const p = { ...createPlayerProfile(playerId, "Legacy Driver"), progression: legacy };
    r.restoreProgress({ ...r.getProgress(), player: p });
    expect(r.getSnapshot().selectedVehicleId).toBeNull();
    expect(r.getSetupOrNull()).toBeNull();
    expect(r.getProgress().player?.progression).toEqual(legacy);
    r.reset();
    expect(r.getProgress().player?.progression).toEqual(legacy);
    r.start();
    expect(r.getSnapshot().status).toBe("paused");
    r.restoreProgress({ ...r.getProgress(), player: null });
    expect(r.getSnapshot().selectedVehicleId).toBeNull();
    expect(r.getSnapshot().player).toBeNull();
  });

  it("does not auto-select or loan an unowned released vehicle", () => {
    const r = runtime(simulatedRelease);
    expect(r.getSnapshot().selectedVehicleId).toBeNull();
    r.createPlayer(playerId, "New Driver");
    expect(() => r.selectVehicle(selected)).toThrow("owned vehicle");
    r.start();
    expect(r.getSnapshot().status).toBe("paused");
    const owned = acquire(emptyProgression(), "new-car", selected, simulatedRelease);
    r.updateGarage(owned);
    expect(r.getSnapshot().selectedVehicleId).toBe(selected);
    expect(r.getSetupOrNull()?.powertrain.chassis.id).toBe(selected);
    r.start();
    expect(r.getSnapshot().status).toBe("running");
    r.pause();
    r.updateGarage(emptyProgression());
    expect(r.getSnapshot().selectedVehicleId).toBeNull();
    expect(r.getSetupOrNull()).toBeNull();
    expect(r.getSnapshot().powertrain.engine.rpm).toBe(0);
  });

  it("selects an eligible owned vehicle if the saved active vehicle is unavailable", () => {
    const r = runtime(simulatedRelease);
    const mixed = { ...acquire(legacy, "new-car", selected, simulatedRelease), activeVehicleId: legacy.activeVehicleId };
    r.restoreProgress({ ...r.getProgress(), player: { ...createPlayerProfile(playerId, "Mixed Garage"), progression: mixed } });
    expect(r.getSnapshot().selectedVehicleId).toBe(selected);
    expect(r.getProgress().player?.progression).toEqual(mixed);
    r.restoreProgress({ ...r.getProgress(), player: null });
    expect(r.getSnapshot().selectedVehicleId).toBeNull();
  });
});

import { describe, expect, it, vi } from "vitest";
import { createGameRuntime } from "./runtime";
import { STEP_MS } from "./clock";
import { acquire } from "../domain/store";
import { emptyProgression } from "../domain/progression";
import { kairoId } from "../content/vehicles/diesel-truck/kairo-d300-ec-2026";
function withOwnedTruck(){
  const game=createGameRuntime();
  game.createPlayer("123e4567-e89b-42d3-a456-426614174000","Driver");
  game.updateGarage(acquire(emptyProgression(),"test-owned",kairoId));
  return game;
}
describe("V01 released selection", () => {
  it("starts without a preview and requires actual ownership", () => {
    const game=createGameRuntime();
    expect(game.getSnapshot().selectedVehicleId).toBeNull();
    expect(()=>game.selectVehicle(kairoId)).toThrow(/owned vehicle/);
    const owned=withOwnedTruck();
    expect(owned.getSnapshot().selectedVehicleId).toBe(kairoId);
    const listener=vi.fn();
    owned.on("stateChanged",listener);
    owned.selectVehicle(kairoId);
    expect(listener).not.toHaveBeenCalled();
  });
  it("rejects unknown and retired selections without modifying running state", () => {
    const game=withOwnedTruck();
    const before=game.getSnapshot();
    expect(()=>game.selectVehicle("invalid")).toThrow();
    expect(game.getSnapshot()).toBe(before);
    game.start();
    const running=game.getSnapshot();
    expect(()=>game.selectVehicle("prototype-fwd")).toThrow();
    expect(game.getSnapshot()).toBe(running);
  });
  it("resets transient clock while preserving profile and settings", () => {
    const game=withOwnedTruck();
    game.updateSettings({fpsLimit:30});
    const {player,settings}=game.getSnapshot();
    game.start();game.advance(STEP_MS*2);game.pause();game.reset();
    expect(game.getSnapshot()).toMatchObject({tick:0,elapsedMs:0,selectedVehicleId:kairoId,status:"paused"});
    expect(game.getSnapshot().player).toBe(player);
    expect(game.getSnapshot().settings).toBe(settings);
  });
  it("restores selected owned content without rewriting save data", () => {
    const game=withOwnedTruck(), progress=game.getProgress();
    game.restoreProgress(progress);
    expect(game.getProgress()).toEqual(progress);
    expect(game.getSnapshot().selectedVehicleId).toBe(kairoId);
  });
});

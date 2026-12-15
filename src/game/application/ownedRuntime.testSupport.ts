// Integration setup uses the same ownership and installation validation as a real save.
import { acquire } from "../domain/store";
import { emptyProgression } from "../domain/progression";
import { vehicleRegistry } from "../domain/vehicles/catalog";
import { kairoId, kairoPackage } from "../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { createGameRuntime } from "./runtime";

export const factory = vehicleRegistry.stockConfiguration(kairoId);
export const builds = [factory, ...kairoPackage.compatibleBuilds.map(b=>b.configuration)];
export function ownedGarage(configuration=factory) {
  const p=acquire(emptyProgression(),"truck",kairoId);
  return {...p,vehicles:[{...p.vehicles[0],configuration}]};
}
export function ownedRuntime(...args:Parameters<typeof createGameRuntime>){
  const game=createGameRuntime(...args);
  game.createPlayer("123e4567-e89b-42d3-a456-426614174000","Driver");
  game.updateGarage(ownedGarage());
  return game;
}

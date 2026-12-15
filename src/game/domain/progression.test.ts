import {describe,expect,it} from "vitest";
import {emptyProgression,parseProgression} from "./progression";
import {vehicleRegistry} from "./vehicles/catalog";
import {createPlayerProfile} from "./player";
import {makeSave,parseSave} from "../application/save/schema";
import {defaultSettings} from "../application/settings";
import {defaultBindings} from "../application/input/bindings";
const config=vehicleRegistry.stockConfiguration("kairo-d300-ec-2026");
const base={...emptyProgression(),vehicles:[{id:"car-1",configuration:config}],activeVehicleId:"car-1",parts:[{id:"part-1",partId:"future-part",quantity:2}],builds:[{id:"build-1",vehicleId:"car-1",configuration:config}],tuningPresets:[{id:"preset-1",vehicleId:"car-1",name:"Strip",values:{boost:1.2}}],achievements:["first-race"],unlocks:["garage"]};
describe("F13 progression schema",()=>{
 it("defaults legacy progression without changing balance or granting ownership",()=>{
 const player=createPlayerProfile("123e4567-e89b-42d3-a456-426614174000","Driver");
 const saved=makeSave({player:{...player,credits:4321,progression:undefined},settings:defaultSettings,bindings:defaultBindings});
 expect(saved.progress.player?.credits).toBe(4321);expect(saved.progress.player?.progression).toEqual(emptyProgression());
 });
 it("round trips owned vehicles, parts, builds and presets as immutable data",()=>{
 const p=parseProgression(base);expect(parseProgression(JSON.parse(JSON.stringify(p)))).toEqual(p);
 expect(Object.isFrozen(p.vehicles[0].configuration)).toBe(true);expect(Object.isFrozen(p.tuningPresets[0].values)).toBe(true);
 });
 it.each([{version:99},{activeVehicleId:"missing"},{reputation:-1},{vehicles:[...base.vehicles,...base.vehicles]},{parts:[{id:"p",partId:"p",quantity:0}]},{builds:[{id:"b",vehicleId:"missing",configuration:config}]},{vehicles:[{id:"car-1",configuration:{...config,engineId:"missing"}}]},{tuningPresets:[{id:"p",vehicleId:"car-1",name:"Bad",values:{boost:Infinity}}]}])("rejects invalid progression %j",patch=>expect(()=>parseProgression({...base,...patch})).toThrow());
 it("round trips progression through existing save parser",()=>{
 const player=createPlayerProfile("123e4567-e89b-42d3-a456-426614174000","Driver");
 const saved=makeSave({player:{...player,progression:parseProgression(base)},settings:defaultSettings,bindings:defaultBindings});
 expect(parseSave(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
 });
});

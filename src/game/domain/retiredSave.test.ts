import {claimPersistedRace,settleFinish} from "./economy/settlement";
import { describe, it, expect } from "vitest";
import { parseProgression, emptyProgression } from "./progression";
import { packageVehicleRegistry } from "./vehicles/catalog";
import { productionCatalog } from "./vehicles/availability";
import { retiredPrototypeIds } from "./vehicles/retiredIds";
import { choosePlayableModel, assertLegacyOwnershipPreserved } from "./vehicles/legacyOwnership";
import { buildLock } from "./cup";
import { closeUnavailableCup } from "./competitionArchive";
import { createPlayerProfile } from "./player";
import { parsePendingRace } from "./economy/pendingRace";
import { makeSave, parseSave } from "../application/save/schema";
import { migrateVehicleSave } from "../application/save/vehicleMigration";
import { defaultBindings } from "../application/input/bindings";
import { defaultSettings } from "../application/settings";

const model = "prototype-rwd", kairo = "kairo-d300-ec-2026";
const config = {vehicleId:model, engineId:"petrol-i6-turbo", transmissionId:"manual-6-sport"};
const old = {id:"old-owned", configuration:config, installed:["sport"], tune:{final:3.5}, style:{paint:2}};
const raw = {...emptyProgression(), vehicles:[old], activeVehicleId:old.id,
  parts:[{id:"part-sport",partId:"sport",quantity:1}],
  builds:[{id:"old-build",vehicleId:old.id,configuration:config}],
  tuningPresets:[{id:"old-tune",vehicleId:old.id,name:"Saved",values:{final:3.5}}],
  unlocks:["blueprint-arc"], reputation:15};
const at = new Date("2026-12-14T00:00:00.000Z");
const identity = createPlayerProfile("123e4567-e89b-42d3-a456-426614174000","Legacy Driver");
const doc = (progression= parseProgression(raw)) => makeSave({player:{...identity,credits:4321,xp:750,level:2,progression},
  settings:defaultSettings,bindings:defaultBindings},at);

describe("PVR06 historical saves without chassis definitions", () => {
  it("retains every historical vehicle ID without a package lookup or generated car", () => {
    for (const vehicleId of retiredPrototypeIds) {
      expect(()=>packageVehicleRegistry.getVehicle(vehicleId)).toThrow();
      const configuration={...config,vehicleId};
      const p=parseProgression({...raw,vehicles:[{...old,configuration}],builds:[]});
      expect(p.vehicles[0].configuration).toEqual(configuration);
      expect(choosePlayableModel(p,vehicleId,productionCatalog)).toBeNull();
    }
  });
  it("preserves historical ownership, tuning, inventory and credits and is idempotent", () => {
    const original=doc(), before=JSON.stringify(original);
    const migrated=migrateVehicleSave(original);
    expect(migrated.policyVersion).toBe(2);
    expect(migrated.document).toEqual(original);
    expect(migrated.ownership.preferredPlayableId).toBeNull();
    expect(migrated.ownership.archived).toEqual(original.progress.player!.progression!.vehicles);
    expect(migrateVehicleSave(migrated.document)).toEqual(migrated);
    expect(JSON.stringify(original)).toBe(before);
    expect(migrated.document.progress.player?.credits).toBe(4321);
  });
  it("uses an existing released owned model instead of an archived selection, never grants one", () => {
    const p=parseProgression({...raw,vehicles:[old,{id:"owned-kairo",configuration:packageVehicleRegistry.stockConfiguration(kairo)}]});
    expect(choosePlayableModel(p,model,productionCatalog)).toBe(kairo);
    expect(p.activeVehicleId).toBe(old.id);
    expect(()=>assertLegacyOwnershipPreserved(p,{...p,vehicles:p.vehicles.slice(1)},productionCatalog)).toThrow(/archived vehicle/);
  });
  it("keeps strict registered vehicle checks, unknown IDs and malformed historical data rejected", () => {
    for(const configuration of [{...config,vehicleId:"unknown-model"},{...config,engineId:"unknown-engine"},
      {...config,layout:"invalid"},{...config,conversionParts:["unknown"]}])
      expect(()=>parseProgression({...raw,vehicles:[{...old,configuration}],builds:[]})).toThrow();
    expect(()=>parseProgression({...raw,vehicles:[{...old,tune:{final:Infinity}}]})).toThrow();
    expect(()=>parseProgression({...raw,vehicles:[{...old,configuration:{...packageVehicleRegistry.stockConfiguration(kairo),layout:"FWD"}}],builds:[]})).toThrow();
  });
  it("retains paid historical cup lock and field, closes only on explicit archive without changing balances", () => {
    const field=Array.from({length:7},(_,i)=>({vehicle:model,seed:i+1,difficulty:1 as const}));
    const bracket={version:2,id:"old-cup",cup:"open",owner:old.id,lock:buildLock(old),round:1,field,opponents:[field[0],field[2],field[3]]};
    const p=parseProgression({...raw,bracket});
    expect(migrateVehicleSave(doc(p)).ownership.blockedEvent).toBe(true);
    expect(p.bracket).toEqual(bracket);
    const closed=closeUnavailableCup(p,bracket.id,productionCatalog);
    expect(closed.cupHistory?.[0]).toEqual({id:bracket.id,cup:"open",wins:1});
    expect(closed.vehicles).toEqual(p.vehicles);
    expect(doc(closed).progress.player?.credits).toBe(4321);
    expect(()=>closeUnavailableCup(closed,bracket.id,productionCatalog)).toThrow();
    expect(()=>parseProgression({...raw,bracket:{...bracket,lock:"bad"}})).toThrow();
  });
  it("preserves a completed but unclaimed historical race, without automatic payment", () => {
    const pendingRace=parsePendingRace({playerId:identity.id,outcome:"player",rules:{difficulty:1},
      pass:{id:"pending-old",vehicleId:model,trackId:"professional",distanceId:"quarter",rtMs:100,etMs:15000,trapMps:40,completedAt:at.toISOString()}},identity.id);
    const saved=doc();
    const next=parseSave({...saved,progress:{...saved.progress,player:{...saved.progress.player,pendingRace}}});
    expect(next.progress.player?.pendingRace).toEqual(pendingRace);
    expect(next.progress.player?.credits).toBe(4321);
    expect(parseSave(next)).toEqual(next);
    const player=next.progress.player!;
    expect(()=>settleFinish(player,pendingRace!.pass,"player",pendingRace!.rules)).toThrow();
    expect(()=>claimPersistedRace({...player,progression:emptyProgression()})).toThrow();
    expect(()=>claimPersistedRace({...player,pendingRace:{...pendingRace!,rules:{difficulty:2,rival:"front"}}})).toThrow();
    const paid=claimPersistedRace(player);
    expect(paid.progression!.vehicles).toEqual(player.progression!.vehicles);
    expect(paid.progression!.raceHistory[0].id).toBe("pending-old");
    expect(paid.credits).toBeGreaterThan(4321);
    expect(paid.pendingRace).toBeUndefined();
    expect(()=>claimPersistedRace(paid)).toThrow();
  });
});

describe("PVR08 explicit settlement for a saved retired entry",()=>{
  const pass={id:"archived-finish",vehicleId:model,trackId:"professional",distanceId:"quarter",
    rtMs:125,etMs:15000,trapMps:40,completedAt:at.toISOString()};
  const pending=(rules:unknown)=>parsePendingRace({playerId:identity.id,outcome:"player",pass,rules},identity.id);
  it("validates the locked cup owner, entry, round and difficulty before issuing a final prize",()=>{
    const field=Array.from({length:7},(_,i)=>({vehicle:model,seed:i+1,difficulty:1}));
    const bracket={version:2,id:"archived-open",cup:"open",owner:old.id,lock:buildLock(old),
      round:2,field,opponents:[field[0],field[2],field[3]]};
    const player=doc(parseProgression({...raw,bracket})).progress.player!;
    const rules={cupId:bracket.id,round:2,difficulty:1};
    for(const mismatch of [{cupId:"other"},{round:1},{difficulty:2}]){
      expect(()=>claimPersistedRace({...player,pendingRace:pending({...rules,...mismatch})})).toThrow("Mismatched event");
    }
    const paid=claimPersistedRace({...player,pendingRace:pending(rules)});
    expect(paid.progression?.cupHistory?.[0]).toEqual({id:bracket.id,cup:"open",wins:3});
    expect(paid.progression?.raceHistory[0].prize).toBe(6400);
    expect(paid.progression?.vehicles).toEqual(player.progression?.vehicles);
    expect(paid.ledger?.entries).toHaveLength(1);
    expect(paid.credits).toBe(player.credits+paid.progression!.raceHistory[0].reward!);
    expect(paid.pendingRace).toBeUndefined();
  });
  it("keeps career credit and the original build without reactivating the archived chassis",()=>{
    const player=doc().progress.player!;
    const paid=claimPersistedRace({...player,pendingRace:pending({rival:"quay",difficulty:1})});
    expect(paid.progression?.unlocks).toContain("rival-v1-quay");
    expect(paid.progression?.raceHistory[0].prize).toBe(500);
    expect(choosePlayableModel(paid.progression,model)).toBeNull();
    expect(paid.progression?.builds).toEqual(player.progression?.builds);
    expect(paid.progression?.tuningPresets).toEqual(player.progression?.tuningPresets);
  });
});

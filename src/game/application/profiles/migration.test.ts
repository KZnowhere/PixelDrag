import {describe,expect,it,vi} from "vitest";
import {migrateLegacySave} from "./migration";
import {createProfileRepository,parseProfileSnapshot,type ProfileStore,type ProfileSnapshot} from "./repository";
import {makeSave} from "../save/schema";
import {defaultBindings} from "../input/bindings";
import {defaultSettings} from "../settings";
import {createPlayerProfile} from "../../domain/player";
import {SaveConflictError} from "../save/storage";
const id="123e4567-e89b-42d3-a456-426614174000",other="123e4567-e89b-42d3-a456-426614174001";
const doc=(name="Driver",playerId=id)=>makeSave({player:{...createPlayerProfile(playerId,name),credits:12345,level:4,xp:1200},bindings:defaultBindings,settings:defaultSettings},new Date("2026-01-01T00:00:00.000Z"));
function fixture(current:unknown=doc(),backup:unknown=null){
 let stored:unknown=null;
 const source={read:vi.fn(async()=>({revision:3,current,backup}))};
 const destination:ProfileStore={read:async()=>stored,commit:vi.fn(async(expected:number,next:ProfileSnapshot)=>{
  if(parseProfileSnapshot(stored).revision!==expected)throw new SaveConflictError();
  stored=JSON.parse(JSON.stringify(next));
 })};
 return {source,destination};
}
describe("F12 legacy migration",()=>{
 it.each([0,1,2])("preserves identity and balance from version %s",async(version)=>{
  const original=doc(),current=version===0?{version,savedAt:original.savedAt,...original.progress}:{...original,version};
  const f=fixture(current,doc("Old"));
  const result=await migrateLegacySave(f.source,f.destination);
  expect(result.profiles[0].current).toEqual(original);
  expect(result.profiles[0].backup).toEqual(doc("Old"));
  expect(result.legacyMigrated).toBe(true);
  expect(await migrateLegacySave(f.source,f.destination)).toEqual(result);
  expect(f.source.read).toHaveBeenCalledOnce();
  expect(f.destination.commit).toHaveBeenCalledOnce();
 });
 it("preserves a different backup identity separately",async()=>{
  const f=fixture(doc(),doc("Other",other));
  const result=await migrateLegacySave(f.source,f.destination);
  expect(result.profiles.map(p=>p.id)).toEqual([id,other]);
  expect(result.profiles.every(p=>p.backup===null)).toBe(true);
 });
 it("does not overwrite a conflicting local identity",async()=>{
  const f=fixture(),repo=createProfileRepository(f.destination);
  await repo.create(0,doc("Newer"));
  await expect(migrateLegacySave(f.source,f.destination)).rejects.toThrow("conflicts");
  expect((await repo.get(id))?.current.progress.player?.name).toBe("Newer");
 });
 it("rejects corrupt source without writing marker",async()=>{
  const f=fixture({version:99});
  await expect(migrateLegacySave(f.source,f.destination)).rejects.toThrow();
  expect(f.destination.commit).not.toHaveBeenCalled();
 });
 it("can retry quota failure without duplicating records",async()=>{
  const f=fixture();vi.mocked(f.destination.commit).mockRejectedValueOnce(new Error("Quota"));
  await expect(migrateLegacySave(f.source,f.destination)).rejects.toThrow("Quota");
  expect((await migrateLegacySave(f.source,f.destination)).profiles).toHaveLength(1);
 });
});

describe("F14 migration cutover safety",()=>{
 it("migrates guest settings and a different named backup without merging identities",async()=>{
  const guest=makeSave({player:null,settings:{...defaultSettings,masterVolume:23},bindings:defaultBindings});
  const f=fixture(guest,doc());
  const result=await migrateLegacySave(f.source,f.destination);
  expect(result.guest?.current).toEqual(guest);
  expect(result.profiles[0].current).toEqual(doc());
  expect(result.legacyMigrated).toBe(true);
 });
 it("recovers explicitly from valid legacy backup without changing the original",async()=>{
  const f=fixture({version:999},doc("Recovery"));
  await expect(migrateLegacySave(f.source,f.destination)).rejects.toThrow();
  const result=await migrateLegacySave(f.source,f.destination,true);
  expect(result.profiles[0].current).toEqual(doc("Recovery"));
  expect(await f.source.read()).toEqual({revision:3,current:{version:999},backup:doc("Recovery")});
 });
 it("allows two concurrent boots to converge on one migration marker",async()=>{
  const f=fixture();
  const [a,b]=await Promise.all([migrateLegacySave(f.source,f.destination),migrateLegacySave(f.source,f.destination)]);
  expect(a).toEqual(b);expect(a.revision).toBe(1);expect(a.profiles).toHaveLength(1);
  expect((await createProfileRepository(f.destination).read()).legacyMigrated).toBe(true);
 });
 it("fails closed for a missing backup or guest conflict",async()=>{
  const f=fixture();
  await expect(migrateLegacySave(f.source,f.destination,true)).rejects.toThrow("No valid legacy backup");
  const guest=makeSave({player:null,settings:defaultSettings,bindings:defaultBindings});
  const g=fixture(guest),repo=createProfileRepository(g.destination);
  await repo.saveGuest(0,makeSave({...guest.progress,settings:{...defaultSettings,masterVolume:23}}));
  await expect(migrateLegacySave(g.source,g.destination)).rejects.toThrow("guest settings conflict");
  expect((await repo.read()).legacyMigrated).toBeUndefined();
 });
});

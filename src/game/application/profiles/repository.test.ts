import {describe,expect,it,vi} from "vitest";
import {createProfileRepository,parseProfileSnapshot,emptyProfiles,type ProfileStore,type ProfileSnapshot} from "./repository";
import {makeSave} from "../save/schema";
import {SaveConflictError} from "../save/storage";
import {defaultBindings} from "../input/bindings";
import {defaultSettings} from "../settings";
import {createPlayerProfile} from "../../domain/player";
const a="123e4567-e89b-42d3-a456-426614174000",b="123e4567-e89b-42d3-a456-426614174001";
const doc=(id=a,name="Driver",credits=4321)=>makeSave({player:{...createPlayerProfile(id,name),credits},bindings:defaultBindings,settings:defaultSettings},new Date("2026-01-01T00:00:00.000Z"));
function memory(initial:unknown=null){
  let value=initial;
  const store:ProfileStore={
    read:vi.fn(async()=>value),
    commit:vi.fn(async(expected:number,next:ProfileSnapshot)=>{
      if(parseProfileSnapshot(value).revision!==expected)throw new SaveConflictError();
      value=JSON.parse(JSON.stringify(next));
    }),
  };
  return {store,value:()=>value};
}
describe("F09 profile repository",()=>{
  it("reads an absent repository without writes or browser dependencies",async()=>{
    const m=memory(),repo=createProfileRepository(m.store);
    expect(await repo.read()).toBe(emptyProfiles);expect(await repo.get(a)).toBeNull();
    expect(m.store.commit).not.toHaveBeenCalled();
  });
  it("creates and reloads records with existing balance, settings and identity intact",async()=>{
    const m=memory(),repo=createProfileRepository(m.store);
    const next=await repo.create(0,doc());
    expect(next.revision).toBe(1);
    expect(await createProfileRepository(m.store).get(a.toUpperCase())).toEqual({id:a,current:doc(),backup:null});
    expect((await repo.get(a))?.current.progress.player?.credits).toBe(4321);
    expect(Object.isFrozen(next.profiles[0].current.progress.player)).toBe(true);
  });
  it("keeps save and backup scoped to the target profile",async()=>{
    const m=memory(),repo=createProfileRepository(m.store);
    await repo.create(0,doc());await repo.create(1,doc(b,"Other",7654));
    const updated=await repo.save(2,a,doc(a,"Renamed",4321));
    expect(updated.revision).toBe(3);
    expect(await repo.get(a)).toEqual({id:a,current:doc(a,"Renamed",4321),backup:doc()});
    expect(await repo.get(b)).toEqual({id:b,current:doc(b,"Other",7654),backup:null});
    expect((await repo.save(3,a,doc(a,"Renamed",4321))).revision).toBe(3);
    expect(m.store.commit).toHaveBeenCalledTimes(3);
  });
  it("rejects duplicate, missing, mismatched and anonymous profiles",async()=>{
    const m=memory(),repo=createProfileRepository(m.store);await repo.create(0,doc());
    await expect(repo.create(1,doc())).rejects.toThrow("already exists");
    await expect(repo.save(1,b,doc(b))).rejects.toThrow("not found");
    await expect(repo.save(1,a,doc(b))).rejects.toThrow("identity mismatch");
    await expect(repo.create(1,makeSave({...doc().progress,player:null}))).rejects.toThrow("identity");
    expect(m.store.commit).toHaveBeenCalledOnce();
  });
  it("rejects a stale expected revision and concurrent commits across repositories",async()=>{
    const m=memory(),one=createProfileRepository(m.store),two=createProfileRepository(m.store);
    const outcomes=await Promise.allSettled([one.create(0,doc()),two.create(0,doc(b))]);
    expect(outcomes.filter(o=>o.status==="fulfilled")).toHaveLength(1);
    expect(outcomes.find(o=>o.status==="rejected")).toMatchObject({reason:expect.any(SaveConflictError)});
    await expect(two.create(0,doc(b))).rejects.toBeInstanceOf(SaveConflictError);
    expect((await one.read()).profiles).toHaveLength(1);
  });
  it("does not hide read corruption or overwrite storage on read failure",async()=>{
    const m=memory({version:99}),repo=createProfileRepository(m.store);
    await expect(repo.read()).rejects.toThrow("Unsupported");
    await expect(repo.create(0,doc())).rejects.toThrow("Unsupported");
    vi.mocked(m.store.read).mockRejectedValueOnce(new Error("Denied"));
    await expect(repo.create(0,doc())).rejects.toThrow("Denied");
    expect(m.store.commit).not.toHaveBeenCalled();
  });
  it("does not report success or mutate prior state after a failed commit",async()=>{
    const m=memory(),repo=createProfileRepository(m.store);await repo.create(0,doc());
    const before=m.value();
    vi.mocked(m.store.commit).mockRejectedValueOnce(new Error("Quota"));
    await expect(repo.save(1,a,doc(a,"New"))).rejects.toThrow("Quota");
    expect(m.value()).toBe(before);expect((await repo.read()).revision).toBe(1);
  });
  it("validates envelope, backup identity, duplicate IDs, and legacy payload boundaries",()=>{
    const row={id:a,current:doc(),backup:null};
    const envelope={version:1,revision:1,profiles:[row]};
    expect(()=>parseProfileSnapshot({...envelope,revision:0})).toThrow();
    expect(()=>parseProfileSnapshot({...envelope,profiles:[row,row]})).toThrow("Duplicate");
    expect(()=>parseProfileSnapshot({...envelope,profiles:[{...row,backup:doc(b)}]})).toThrow("identity mismatch");
    expect(()=>parseProfileSnapshot({...envelope,profiles:[{...row,current:{...doc(),version:1}}]})).toThrow("migration");
    expect(()=>parseProfileSnapshot(undefined)).toThrow();
    expect(Object.isFrozen(parseProfileSnapshot(envelope).profiles)).toBe(true);
  });
});

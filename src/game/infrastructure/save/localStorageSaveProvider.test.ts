import {describe,expect,it,vi} from "vitest";
import {createLocalStorageSaveProvider,PROFILE_STORAGE_KEY,PROFILE_LOCK_NAME,type ProfileLock} from "./localStorageSaveProvider";
import {createProfileRepository} from "../../application/profiles/repository";
import {makeSave} from "../../application/save/schema";
import {defaultSettings} from "../../application/settings";
import {defaultBindings} from "../../application/input/bindings";
import {createPlayerProfile} from "../../domain/player";
import {SaveConflictError} from "../../application/save/storage";
const a="123e4567-e89b-42d3-a456-426614174000",b="123e4567-e89b-42d3-a456-426614174001";
const doc=(id=a,name="Driver")=>makeSave({player:createPlayerProfile(id,name),settings:defaultSettings,bindings:defaultBindings});
function fixture(){
  const data=new Map<string,string>();
  const storage={getItem:vi.fn((k:string)=>data.get(k)??null),setItem:vi.fn((k:string,v:string)=>{data.set(k,v);})};
  let queue=Promise.resolve();
  const lock:ProfileLock={run:<T>(name:string,operation:()=>T)=>{
    expect(name).toBe(PROFILE_LOCK_NAME);
    const result=queue.then(operation);queue=result.then(()=>{},()=>{});return result;
  }};
  const provider=()=>createLocalStorageSaveProvider({storage:()=>storage,lock});
  return {data,storage,lock,provider};
}
describe("F11 LocalStorage provider",()=>{
  it("stores a whole validated document at one key and reloads both profiles",async()=>{
    const f=fixture(),repo=createProfileRepository(f.provider());await repo.create(0,doc());await repo.create(1,doc(b));
    await repo.save(2,a,doc(a,"Edited"));
    const next=await createProfileRepository(f.provider()).read();
    expect(next.revision).toBe(3);expect(next.profiles).toHaveLength(2);
    expect(next.profiles[0].backup?.progress.player?.name).toBe("Driver");
    expect([...f.data.keys()]).toEqual([PROFILE_STORAGE_KEY]);expect(f.storage.setItem).toHaveBeenCalledTimes(3);
  });
  it("serializes competing providers and rejects the stale writer under the lock",async()=>{
    const f=fixture(),one=createProfileRepository(f.provider()),two=createProfileRepository(f.provider());
    const results=await Promise.allSettled([one.create(0,doc()),two.create(0,doc(b))]);
    expect(results.filter(x=>x.status==="fulfilled")).toHaveLength(1);
    expect(results.find(x=>x.status==="rejected")).toMatchObject({reason:expect.any(SaveConflictError)});
    expect(f.storage.setItem).toHaveBeenCalledOnce();
  });
  it.each(["null","{","{}",JSON.stringify({version:99})])("does not overwrite malformed data %s",async raw=>{
    const f=fixture();f.data.set(PROFILE_STORAGE_KEY,raw);
    await expect(createProfileRepository(f.provider()).create(0,doc())).rejects.toThrow();
    expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(raw);expect(f.storage.setItem).not.toHaveBeenCalled();
  });
  it("propagates storage quota errors without changing the previous document",async()=>{
    const f=fixture(),repo=createProfileRepository(f.provider());await repo.create(0,doc());
    const before=f.data.get(PROFILE_STORAGE_KEY);
    f.storage.setItem.mockImplementationOnce(()=>{throw new Error("Quota");});
    await expect(repo.save(1,a,doc(a,"Edited"))).rejects.toThrow("Quota");expect(f.data.get(PROFILE_STORAGE_KEY)).toBe(before);
  });
  it("fails closed when the lock is unavailable or storage read is denied",async()=>{
    const f=fixture();
    const provider=createLocalStorageSaveProvider({storage:()=>f.storage,lock:{run:async()=>{throw new Error("Locks unavailable");}}});
    await expect(createProfileRepository(provider).create(0,doc())).rejects.toThrow("Locks");
    f.storage.getItem.mockImplementationOnce(()=>{throw new Error("Denied");});
    await expect(createProfileRepository(provider).create(0,doc())).rejects.toThrow("Denied");
    expect(f.storage.setItem).not.toHaveBeenCalled();
  });
});

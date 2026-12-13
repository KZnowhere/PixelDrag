import {parseProfileSnapshot,type ProfileStore,type ProfileSnapshot} from "../../application/profiles/repository";
import {SaveConflictError} from "../../application/save/storage";

export const PROFILE_STORAGE_KEY="pixeldrag-profiles-v1";
export const PROFILE_LOCK_NAME="pixeldrag-profiles-v1:commit";
export const MAX_PROFILE_BYTES=2*1024*1024;
export interface ProfileLock {
  run<T>(name:string,operation:()=>T):Promise<T>;
}
export interface ProfileStorageAccess {
  storage():Pick<Storage,"getItem"|"setItem">;
  lock:ProfileLock;
}
const browserAccess:ProfileStorageAccess={
  storage:()=>window.localStorage,
  lock:{run:async(name,operation)=>{
    if(typeof navigator==="undefined"||!navigator.locks)throw new Error("Web Locks unavailable; profile writes disabled");
    return navigator.locks.request(name,{mode:"exclusive"},operation);
  }},
};
function checkSize(raw:string){
  if(new TextEncoder().encode(raw).byteLength>MAX_PROFILE_BYTES)throw new Error("Profile storage exceeds 2 MiB limit");
}
/** One document per origin; all cooperating writers share one exclusive Web Lock.
 * No multi-key write or unsafe fallback when Web Locks is unavailable. */
export function createLocalStorageSaveProvider(access:ProfileStorageAccess=browserAccess):ProfileStore{
  const read=()=>{
    const raw=access.storage().getItem(PROFILE_STORAGE_KEY);
    if(raw===null)return null;
    checkSize(raw);
    const parsed:unknown=JSON.parse(raw);
    if(parsed===null)throw new Error("Invalid stored profile document");
    return parseProfileSnapshot(parsed);
  };
  return {
    read:async()=>read(),
    commit:async(expected:number,next:ProfileSnapshot)=>{
      if(!Number.isSafeInteger(expected)||expected<0||expected>=Number.MAX_SAFE_INTEGER)throw new RangeError("Invalid expected revision");
      const parsed=parseProfileSnapshot(next);
      if(parsed.revision!==expected+1)throw new Error("Invalid commit revision");
      const raw=JSON.stringify(parsed);checkSize(raw);
      await access.lock.run(PROFILE_LOCK_NAME,()=>{
        const current=read();
        if((current?.revision??0)!==expected)throw new SaveConflictError();
        access.storage().setItem(PROFILE_STORAGE_KEY,raw);
      });
    },
  };
}

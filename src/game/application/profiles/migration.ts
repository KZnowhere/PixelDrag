import type {SaveDocument} from "../save/schema";
import {migrateVehicleSave} from "../save/vehicleMigration";
import {SaveConflictError,type SaveStorage} from "../save/storage";
import {parseProfileSnapshot,type ProfileStore,type ProfileRecord,type ProfileSnapshot} from "./repository";

/** One atomic destination commit includes migration marker. Source is read-only.
 * Existing same-ID destination is never overwritten. Recovery is explicit. */
export async function migrateLegacySave(source:Pick<SaveStorage,"read">,destination:ProfileStore,backupOnly=false):Promise<ProfileSnapshot>{
  const before=parseProfileSnapshot(await destination.read());
  if(before.legacyMigrated)return before;
  const slot=await source.read();
  if(backupOnly&&!slot)throw new Error("No valid legacy backup");
  let guest=before.guest;
  const records:ProfileRecord[]=[...before.profiles];
  if(slot){
    if(backupOnly&&slot.backup==null)throw new Error("No valid legacy backup");
    const current=migrateVehicleSave(backupOnly?slot.backup:slot.current).document;
    const backup=backupOnly||slot.backup==null?null:migrateVehicleSave(slot.backup).document;
    const add=(doc:SaveDocument,previous:SaveDocument|null)=>{
      const id=doc.progress.player?.id;
      if(!id)return;
      const existing=records.find(p=>p.id===id);
      if(existing){
        if(JSON.stringify(existing.current)!==JSON.stringify(doc)||
          (previous&&JSON.stringify(existing.backup)!==JSON.stringify(previous)))
          throw new Error("Legacy profile conflicts with existing profile; export both saves before recovery");
        return;
      }
      records.push(Object.freeze({id,current:doc,backup:previous}));
    };
    const same=!!current.progress.player&&current.progress.player.id===backup?.progress.player?.id;
    add(current,same?backup:null);
    if(backup&&!same)add(backup,null);
    const guestDoc=current.progress.player?backup&&!backup.progress.player?backup:null:current;
    if(guestDoc){
      if(guest&&JSON.stringify(guest.current)!==JSON.stringify(guestDoc))throw new Error("Legacy guest settings conflict with local settings");
      guest=guest??Object.freeze({current:guestDoc,backup:guestDoc===current&&backup&&!backup.progress.player?backup:null});
    }
  }
  if(before.revision>=Number.MAX_SAFE_INTEGER)throw new Error("Repository revision exhausted");
  const next:ProfileSnapshot=Object.freeze({...before,revision:before.revision+1,profiles:Object.freeze(records),...(guest?{guest}:{}),legacyMigrated:true});
  try{await destination.commit(before.revision,next);}catch(e){
    if(!(e instanceof SaveConflictError))throw e;
    const winner=parseProfileSnapshot(await destination.read());
    if(!winner.legacyMigrated)throw e;
    return winner;
  }
  const verified=parseProfileSnapshot(await destination.read());
  if(!verified.legacyMigrated||verified.revision<next.revision)throw new Error("Migration verification failed");
  return verified;
}

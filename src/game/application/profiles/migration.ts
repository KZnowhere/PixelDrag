import {parseSave,type SaveDocument} from "../save/schema";
import type {SaveStorage} from "../save/storage";
import {parseProfileSnapshot,type ProfileStore,type ProfileRecord,type ProfileSnapshot} from "./repository";

/** One atomic destination commit includes migration marker. Source is read-only.
 * Existing same-ID destination is never overwritten. Recovery is explicit. */
export async function migrateLegacySave(source:Pick<SaveStorage,"read">,destination:ProfileStore):Promise<ProfileSnapshot>{
  const before=parseProfileSnapshot(await destination.read());
  if(before.legacyMigrated)return before;
  const slot=await source.read();
  const records:ProfileRecord[]=[...before.profiles];
  if(slot){
    const current=parseSave(slot.current);
    const backup=slot.backup==null?null:parseSave(slot.backup);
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
    // Guest-only settings cannot be attached to a different identity.
    // Original guest documents remain in IndexedDB for recovery.
  }
  if(before.revision>=Number.MAX_SAFE_INTEGER)throw new Error("Repository revision exhausted");
  const next:ProfileSnapshot=Object.freeze({...before,revision:before.revision+1,profiles:Object.freeze(records),legacyMigrated:true});
  await destination.commit(before.revision,next);
  const verified=parseProfileSnapshot(await destination.read());
  if(!verified.legacyMigrated||verified.revision<next.revision)throw new Error("Migration verification failed");
  return verified;
}

"use client";
import {createContext,useContext,useEffect,useState,useSyncExternalStore,type ReactNode} from "react";
import type {SaveManager} from "../../application/save/manager";
import {createIndexedDbStorage} from "../../infrastructure/save/indexedDbStorage";
import {migrateLegacySave} from "../../application/profiles/migration";
import {createProfileRepository} from "../../application/profiles/repository";
import {createProfileSession,type ProfileSession} from "../../application/profiles/session";
import {createLocalStorageSaveProvider,PROFILE_STORAGE_KEY} from "../../infrastructure/save/localStorageSaveProvider";
import {useGameRuntime} from "../GameProvider";
import {useTranslation} from "../settings/useSettings";
const SaveContext=createContext<ProfileSession|null>(null);
const ACTIVE_KEY="pixeldrag-active-profile";
const preferredId=()=>{try{return sessionStorage.getItem(ACTIVE_KEY);}catch{return null;}};
const textError=(e:unknown)=>e instanceof Error?e.message:String(e);
function download(data:unknown,name:string){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
 const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function SaveProvider({children}:{children:ReactNode}){
 const [phase,setPhase]=useState<"loading"|"ready"|"error">("loading"),[error,setError]=useState("");
 const [boot]=useState(()=>({source:createIndexedDbStorage(),destination:createLocalStorageSaveProvider()}));
 const start=async(backupOnly=false)=>{
  setPhase("loading");setError("");
  try{await migrateLegacySave(boot.source,boot.destination,backupOnly);setPhase("ready");}
  catch(e){setError(textError(e));setPhase("error");}
 };
 useEffect(()=>{void start();/* one boot per provider */},[]); // eslint-disable-line react-hooks/exhaustive-deps
 if(phase==="loading")return <main id="main-content" aria-busy="true">Loading local save…</main>;
 if(phase==="error")return <main id="main-content"><h1>Save recovery</h1><p role="alert">Save unavailable: {error}</p>
  <p>No data was intentionally overwritten. IndexedDB is retained as a recovery source. Export both sources before recovery.</p>
  <button onClick={()=>void start()}>Retry migration</button>
  <button onClick={()=>{if(window.confirm("Recover from the legacy backup instead of the current legacy save? Original source remains unchanged."))void start(true);}}>Recover legacy backup</button>
  <button onClick={async()=>{try{download(await boot.source.read(),"pixeldrag-legacy-recovery.json");}catch(e){setError(textError(e));}}}>Export legacy recovery source</button>
  <button onClick={()=>{try{download({raw:localStorage.getItem(PROFILE_STORAGE_KEY)},"pixeldrag-local-recovery.json");}catch(e){setError(textError(e));}}}>Export local recovery source</button>
 </main>;
 return <ProfileWorkspace>{children}</ProfileWorkspace>;
}
export function useProfileSession(){const session=useContext(SaveContext);if(!session)throw new Error("SaveProvider is required");return session;}
export function useSaveManager():SaveManager{return useProfileSession();}
export function useSaveStatus(){const manager=useSaveManager();return useSyncExternalStore(manager.subscribe,manager.getSnapshot,manager.getSnapshot);}
function ProfileWorkspace({children}:{children:ReactNode}){
 const runtime=useGameRuntime(),t=useTranslation();
 const [session]=useState(()=>createProfileSession(runtime,createProfileRepository(createLocalStorageSaveProvider()),()=>new Date(),{guest:true,preferredId,selectSingle:true}));
 const status=useSyncExternalStore(session.subscribe,session.getSnapshot,session.getSnapshot);
 const view=useSyncExternalStore(session.subscribe,session.getProfileSnapshot,session.getProfileSnapshot);
 const [name,setName]=useState(""),[error,setError]=useState(""),[working,setWorking]=useState(false);
 useEffect(()=>{const off=session.connect();void session.initialize();return off;},[session]);
 useEffect(()=>{if(status.phase==="loading")return;try{if(view.activeId)sessionStorage.setItem(ACTIVE_KEY,view.activeId);else sessionStorage.removeItem(ACTIVE_KEY);}catch{/* optional tab preference */}},[view.activeId,status.phase]);
 useEffect(()=>{if(!status.dirty&&!view.busy)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue="";};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[status.dirty,view.busy]);
 const run=async(fn:()=>Promise<void>)=>{setWorking(true);setError("");try{await fn();}catch(e){setError(textError(e));}finally{setWorking(false);}};
 const locked=working||view.busy;
 if(status.phase==="loading")return <main id="main-content" aria-busy="true">Loading local profiles…</main>;
 return <SaveContext.Provider value={session}>
  <p className="save-banner" aria-live="polite">{status.phase==="error"?"Save unavailable: "+status.error:status.phase==="saving"?t("Saving…"):status.phase==="restoring"?t("Restoring save…"):status.dirty?t("Unsaved changes"):status.lastSavedAt?t("Local save up to date"):t("No local save yet")}</p>
  <section className="screen-panel" aria-label="Local profiles">
   <h2>Local profiles</h2><p>LocalStorage is the primary save. Original IndexedDB data is retained for recovery.</p>
   <div className="save-actions">{view.snapshot.profiles.map(p=><button key={p.id} disabled={locked||p.id===view.activeId} type="button" onClick={()=>void run(()=>session.select(p.id))}>Play as {p.current.progress.player!.name} · {p.id.slice(-4)}{p.id===view.activeId?" (active)":""}</button>)}</div>
   <form onSubmit={e=>{e.preventDefault();void run(async()=>{await session.create(crypto.randomUUID(),name);setName("");});}}>
    <label>New profile name <input aria-label="New profile name" value={name} onChange={e=>setName(e.target.value)} required maxLength={48} disabled={locked}/></label><button disabled={locked} type="submit">Create local profile</button>
   </form>
   <button type="button" onClick={async()=>{try{download(await createIndexedDbStorage().read(),"pixeldrag-legacy-recovery.json");}catch(e){setError(textError(e));}}}>Export legacy recovery source</button>
   {error&&<p role="alert">{error}</p>}{view.error&&<p role="alert">{view.error}</p>}
  </section>
  <div inert={working||status.phase==="restoring"}>{children}</div>
 </SaveContext.Provider>;
}

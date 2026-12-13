"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createSaveManager, type SaveManager } from "../../application/save/manager";
import { createIndexedDbStorage } from "../../infrastructure/save/indexedDbStorage";
import { migrateLegacySave } from "../../application/profiles/migration";
import { createProfileRepository } from "../../application/profiles/repository";
import { createProfileSession } from "../../application/profiles/session";
import { createLocalStorageSaveProvider } from "../../infrastructure/save/localStorageSaveProvider";
import { defaultSettings } from "../../application/settings";
import { defaultBindings } from "../../application/input/bindings";
import { useGameRuntime } from "../GameProvider";
import { useTranslation } from "../settings/useSettings";

const SaveContext = createContext<SaveManager | null>(null);

const WORKSPACE_KEY="pixeldrag-profile-workspace";
export function SaveProvider({children}:{children:ReactNode}) {
  const [mode,setMode]=useState<"legacy"|"profiles"|null>(null);
  useEffect(()=>{try{setMode(sessionStorage.getItem(WORKSPACE_KEY)==="profiles"?"profiles":"legacy");}catch{setMode("legacy");}},[]);
  const switchMode=(next:"legacy"|"profiles")=>{sessionStorage.setItem(WORKSPACE_KEY,next);setMode(next);};
  if(mode===null)return <main id="main-content" aria-busy="true">Loading local save…</main>;
  return mode==="profiles"?<ProfileWorkspace leave={()=>switchMode("legacy")}>{children}</ProfileWorkspace>:<LegacySaveProvider enter={()=>switchMode("profiles")}>{children}</LegacySaveProvider>;
}

function LegacySaveProvider({ children,enter }: { children: ReactNode; enter:()=>void }) {
  const t = useTranslation();
  const runtime = useGameRuntime();
  const [manager] = useState(() => createSaveManager(runtime, createIndexedDbStorage()));
  const [switching,setSwitching]=useState(false),[switchError,setSwitchError]=useState("");
  const status = useSyncExternalStore(manager.subscribe, manager.getSnapshot, manager.getSnapshot);

  useEffect(() => {
    runtime.restoreProgress({player:null,settings:defaultSettings,bindings:defaultBindings});
    const disconnect = manager.connect();
    void manager.initialize();
    return disconnect;
  }, [manager,runtime]);

  useEffect(() => {
    if (!status.dirty && status.phase !== "saving" && status.phase !== "restoring") return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status.dirty, status.phase]);

  if (status.phase === "loading") {
    return <main id="main-content" aria-busy="true"><h1>PixelDrag</h1><p role="status">Loading local save…</p></main>;
  }
  return (
    <SaveContext.Provider value={manager}>
      <div className="save-banner" aria-live="polite">
        {status.phase === "error" ? <span role="alert">Save unavailable: {status.error} Unsaved progress may be lost. Open Settings to export or recover data.</span> :
          status.phase === "saving" ? t("Saving…") :
          status.phase === "restoring" ? t("Restoring save…") :
          status.dirty ? t("Unsaved changes") : status.lastSavedAt ? t("Local save up to date") : t("No local save yet")}
      </div>
      <div className="save-actions"><button type="button" disabled={switching||!status.canSave||status.phase==="saving"||status.phase==="restoring"} onClick={async()=>{
        setSwitching(true);setSwitchError("");
        try{if(manager.getSnapshot().dirty)await manager.save();if(manager.getSnapshot().dirty)throw new Error("Unsaved edits; retry");await migrateLegacySave(createIndexedDbStorage(),createLocalStorageSaveProvider());enter();}
        catch(e){setSwitchError(e instanceof Error?e.message:String(e));setSwitching(false);}
      }}>Open multiple profiles</button></div>
      {switchError&&<p role="alert">{switchError}</p>}
      <div inert={switching||status.phase === "restoring"}>{children}</div>
    </SaveContext.Provider>
  );
}

export function useSaveManager(): SaveManager {
  const manager = useContext(SaveContext);
  if (!manager) throw new Error("SaveProvider is required");
  return manager;
}

export function useSaveStatus() {
  const manager = useSaveManager();
  return useSyncExternalStore(manager.subscribe, manager.getSnapshot, manager.getSnapshot);
}

function ProfileWorkspace({children,leave}:{children:ReactNode;leave:()=>void}){
  const runtime=useGameRuntime();
  const [session]=useState(()=>createProfileSession(runtime,createProfileRepository(createLocalStorageSaveProvider())));
  const status=useSyncExternalStore(session.subscribe,session.getSnapshot,session.getSnapshot);
  const view=useSyncExternalStore(session.subscribe,session.getProfileSnapshot,session.getProfileSnapshot);
  const [name,setName]=useState(""),[error,setError]=useState(""),[working,setWorking]=useState(false);
  useEffect(()=>{
    const off=session.connect();void session.initialize();return off;
  },[session]);
  useEffect(()=>{
    if(!status.dirty&&!view.busy)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue="";};
    window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);
  },[status.dirty,view.busy]);
  const run=async(fn:()=>Promise<void>)=>{
    setWorking(true);setError("");
    try{await fn();}catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setWorking(false);}
  };
  const locked=working||view.busy;
  return <SaveContext.Provider value={session}>
    <section className="screen-panel" aria-label="Local profiles">
      <h2>Local profiles</h2>
      <p>LocalStorage profiles. Original IndexedDB saves are retained for recovery.</p>
      <p className="save-banner" aria-live="polite">{status.phase==="error"?"Save unavailable: "+status.error:status.dirty?"Unsaved changes":view.busy?"Working…":view.activeId?"Local save up to date":"Choose or create a profile"}</p>
      <div className="save-actions">{view.snapshot.profiles.map(p=><button key={p.id} disabled={locked||p.id===view.activeId} type="button" onClick={()=>void run(()=>session.select(p.id))}>Play as {p.current.progress.player!.name} · {p.id.slice(-4)}{p.id===view.activeId?" (active)":""}</button>)}</div>
      <form onSubmit={e=>{e.preventDefault();void run(async()=>{await session.create(crypto.randomUUID(),name);setName("");});}}>
        <label>New profile name <input aria-label="New profile name" value={name} onChange={e=>setName(e.target.value)} required maxLength={48} disabled={locked}/></label>
        <button disabled={locked} type="submit">Create local profile</button>
      </form>
      <button type="button" disabled={locked} onClick={()=>void run(async()=>{
        if(session.getSnapshot().dirty)await session.save();
        if(session.getSnapshot().dirty)throw new Error("Unsaved edits; export or retry before leaving");
        leave();
      })}>Return to legacy save</button>
      {error&&<p role="alert">{error}</p>}
      {view.error&&<p role="alert">{view.error}</p>}
    </section>
    {view.activeId?<div inert={working||status.phase==="restoring"}>{children}</div>:<main id="main-content"><p>Select a local profile to play.</p></main>}
  </SaveContext.Provider>;
}

"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createSaveManager, type SaveManager } from "../../application/save/manager";
import { createIndexedDbStorage } from "../../infrastructure/save/indexedDbStorage";
import { useGameRuntime } from "../GameProvider";
import { useTranslation } from "../settings/useSettings";

const SaveContext = createContext<SaveManager | null>(null);

export function SaveProvider({ children }: { children: ReactNode }) {
  const t = useTranslation();
  const runtime = useGameRuntime();
  const [manager] = useState(() => createSaveManager(runtime, createIndexedDbStorage()));
  const status = useSyncExternalStore(manager.subscribe, manager.getSnapshot, manager.getSnapshot);

  useEffect(() => {
    const disconnect = manager.connect();
    void manager.initialize();
    return disconnect;
  }, [manager]);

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
      <div inert={status.phase === "restoring"}>{children}</div>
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

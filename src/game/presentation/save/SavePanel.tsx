"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { MAX_BACKUP_BYTES, parseBackup } from "../../application/save/schema";
import { useSaveManager, useSaveStatus } from "./SaveProvider";

export function SavePanel() {
  const manager = useSaveManager();
  const status = useSaveStatus();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const disabled = working || status.phase === "saving" || status.phase === "restoring";

  const run = async (operation: () => Promise<void>, success: string) => {
    setMessage(""); setError(""); setWorking(true);
    try { await operation(); if (success) setMessage(success); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Save operation failed"); }
    finally { setWorking(false); }
  };

  const exportBackup = () => {
    setError(""); setMessage("");
    try {
      const document = manager.exportCurrent();
      const url = URL.createObjectURL(new Blob([JSON.stringify(document, null, 2)], { type: "application/json" }));
      const link = window.document.createElement("a");
      link.href = url;
      link.download = "pixeldrag-save-" + document.savedAt.replace(/[:.]/g, "-") + ".json";
      window.document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Backup export requested.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Export failed"); }
  };

  const importFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void run(async () => {
      if (file.size > MAX_BACKUP_BYTES) throw new Error("Backup exceeds 1 MB");
      const imported = parseBackup(await file.text());
      const identity = imported.progress.player?.name ?? "Guest (no profile)";
      if (!window.confirm("Restore save for " + identity + "? This replaces current profile and keyboard bindings, including unsaved changes.")) return;
      await manager.restore(imported);
      setMessage("Backup restored.");
    }, "");
  };

  return (
    <section className="screen-panel save-panel" aria-labelledby="save-heading">
      <h2 id="save-heading">Save data</h2>
      <p>Profile and keyboard bindings are saved locally in this browser. Race preview state and held controls are not saved.</p>
      <dl className="vehicle-data">
        <dt>Status</dt><dd>{status.phase}{status.dirty ? " / unsaved changes" : ""}</dd>
        <dt>Last saved</dt><dd>{status.lastSavedAt ? new Date(status.lastSavedAt).toLocaleString() : "Never"}</dd>
        <dt>Previous save</dt><dd>{status.hasBackup ? "Available" : "None"}</dd>
      </dl>
      {status.error && <p role="alert">{status.error}</p>}
      <div className="save-actions">
        <button type="button" disabled={disabled || !status.canSave} onClick={() => void run(manager.save, "Save completed.")}>Save now</button>
        <button type="button" disabled={status.phase === "restoring"} onClick={exportBackup}>Export JSON backup</button>
        <button type="button" disabled={disabled || !status.canRestore} onClick={() => fileInput.current?.click()}>Import JSON backup</button>
        <button type="button" disabled={disabled || !status.canRestore || !status.hasBackup} onClick={() => {
          if (window.confirm("Restore the previous local save? This replaces current profile and bindings, including unsaved changes.")) {
            void run(manager.restoreBackup, "Previous save restored.");
          }
        }}>Restore previous save</button>
      </div>
      <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={importFile} />
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      <p className="muted">Keep external backups. Browser storage can be cleared or evicted. If another tab saved newer data, export any unsaved changes and reload; stale writes are blocked. If storage is unavailable, export your current session before leaving.</p>
    </section>
  );
}

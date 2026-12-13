import { parseSlot, SaveConflictError, type SaveSlot, type SaveStorage } from "../../application/save/storage";

const DATABASE = "pixeldrag-save";
const STORE = "slots";
const KEY = "primary";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("IndexedDB is unavailable")); return; }
    const request = indexedDB.open(DATABASE, 1);
    let abandoned = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onblocked = () => { abandoned = true; reject(new Error("Save database is blocked by another tab")); };
    request.onerror = () => reject(request.error ?? new Error("Unable to open save database"));
    request.onsuccess = () => {
      const db = request.result;
      if (abandoned) { db.close(); return; }
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}
export function createIndexedDbStorage(): SaveStorage {
  return {
    async read() {
      const db = await openDatabase();
      try {
        return await new Promise<SaveSlot | null>((resolve, reject) => {
          const tx = db.transaction(STORE, "readonly");
          const request = tx.objectStore(STORE).get(KEY);
          tx.oncomplete = () => {
            try { resolve(parseSlot(request.result)); } catch (error) { reject(error); }
          };
          tx.onabort = () => reject(tx.error ?? new Error("Save read aborted"));
          tx.onerror = () => reject(tx.error ?? new Error("Save read failed"));
        });
      } finally { db.close(); }
    },
    async commit(expectedRevision, current, backup) {
      const db = await openDatabase();
      try {
        return await new Promise<SaveSlot>((resolve, reject) => {
          const tx = db.transaction(STORE, "readwrite");
          const store = tx.objectStore(STORE);
          const read = store.get(KEY);
          let failure: unknown;
          let next: SaveSlot | undefined;
          tx.onabort = () => reject(failure ?? tx.error ?? new Error("Save write aborted"));
          tx.onerror = () => reject(failure ?? tx.error ?? new Error("Save write failed"));
          tx.oncomplete = () => next ? resolve(next) : reject(new Error("Save write did not complete"));
          read.onsuccess = () => {
            try {
              const existing = parseSlot(read.result);
              if ((existing?.revision ?? 0) !== expectedRevision) throw new SaveConflictError();
              if (expectedRevision >= Number.MAX_SAFE_INTEGER) throw new Error("Save revision exhausted");
              next = { revision: expectedRevision + 1, current, backup };
              store.put(next, KEY);
            } catch (error) { failure = error; tx.abort(); }
          };
        });
      } finally { db.close(); }
    },
  };
}

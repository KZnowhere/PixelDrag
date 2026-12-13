import { object, type SaveDocument } from "./schema";

export interface SaveSlot {
  readonly revision: number;
  readonly current: unknown;
  readonly backup: unknown;
}
export interface SaveStorage {
  read(): Promise<SaveSlot | null>;
  /** Atomically replace current and backup only if the stored revision still matches. */
  commit(expectedRevision: number, current: SaveDocument, backup: SaveDocument | null): Promise<SaveSlot>;
}
export function parseSlot(value: unknown): SaveSlot | null {
  if (value === undefined || value === null) return null;
  const slot = object(value);
  if (typeof slot.revision !== "number" || !Number.isSafeInteger(slot.revision) || slot.revision < 1) {
    throw new Error("Invalid save slot revision");
  }
  return { revision: slot.revision, current: slot.current, backup: slot.backup };
}
export class SaveConflictError extends Error {
  constructor() { super("Save changed in another tab. Export your current data and reload before saving again."); this.name = "SaveConflictError"; }
}

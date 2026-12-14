import {parseWalletLedger} from "../../domain/economy/ledger";
import {parsePendingRace,hasSettledRace} from "../../domain/economy/pendingRace";
import {validateBalance} from "../../domain/economy/wallet";
import {parseProgression} from "../../domain/progression";
import { createPlayerProfile, type PlayerProfile } from "../../domain/player";
import { actions, validateBindings, type KeyBindings } from "../input/bindings";

import { defaultSettings, parseSettings, type GameSettings } from "../settings";

export const SAVE_VERSION = 2;
export const MAX_BACKUP_BYTES = 1024 * 1024;
export interface SavedProgress {
  readonly player: PlayerProfile | null;
  readonly bindings: KeyBindings;
  readonly settings: GameSettings;
}
export interface SaveDocument {
  readonly version: 2;
  readonly savedAt: string;
  readonly progress: SavedProgress;
}

export function object(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("Expected save object");
  return value as Record<string, unknown>;
}
function string(value: unknown): string {
  if (typeof value !== "string") throw new Error("Expected save string");
  return value;
}
function integer(value: unknown, min = 0): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min) throw new Error("Invalid save integer");
  return value;
}
function nonnegative(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw new Error("Invalid save number");
  return value;
}

function parsePlayer(value: unknown): PlayerProfile | null {
  if (value === null) return null;
  const p = object(value);
  const identity = createPlayerProfile(string(p.id), string(p.name));
  const s = object(p.stats);
  const racesCompleted = integer(s.racesCompleted);
  const wins = integer(s.wins), losses = integer(s.losses);
  if (wins > racesCompleted || losses > racesCompleted - wins) throw new Error("Invalid race totals");
  const bestQuarterMileMs = s.bestQuarterMileMs === null ? null : nonnegative(s.bestQuarterMileMs);
  if (bestQuarterMileMs !== null && (bestQuarterMileMs === 0 || racesCompleted === 0)) throw new Error("Invalid race record");
  const credits=validateBalance(p.credits),ledger=parseWalletLedger(p.ledger,credits);
  const progression = parseProgression(p.progression);
  const pendingRace = parsePendingRace(p.pendingRace, identity.id);
  if (pendingRace && hasSettledRace({progression,ledger}, pendingRace.pass.id))
    throw new Error("Pending race already settled");
  return Object.freeze({ ...identity, ...(ledger?{ledger}:{}), ...(pendingRace?{pendingRace}:{}), level: integer(p.level, 1), xp: integer(p.xp), credits,
    progression,
    stats: Object.freeze({ racesCompleted, wins, losses, bestQuarterMileMs, totalDistanceM: nonnegative(s.totalDistanceM) }) });
}
export function parseProgress(value: unknown): SavedProgress {
  const p = object(value);
  const b = object(p.bindings);
  const bindings = Object.freeze(Object.fromEntries(actions.map(action => [action, string(b[action])])) as KeyBindings);
  validateBindings(bindings);
  return Object.freeze({ player: parsePlayer(p.player), bindings, settings: parseSettings(p.settings) });
}
export function parseSave(value: unknown): SaveDocument {
  const raw = object(value);
  // Explicit migration contract for the pre-release flat v0 fixture. No production v0 saves existed.
  const progress = raw.version === 0 ? { player: raw.player, bindings: raw.bindings, settings: defaultSettings } :
    raw.version === 1 ? { ...object(raw.progress), settings: defaultSettings } :
    raw.version === SAVE_VERSION ? raw.progress : undefined;
  if (progress === undefined) throw new Error("Unsupported save version");
  const savedAt = string(raw.savedAt);
  const time = new Date(savedAt);
  if (!Number.isFinite(time.getTime()) || time.toISOString() !== savedAt) throw new Error("Invalid save timestamp");
  return Object.freeze({ version: SAVE_VERSION, savedAt, progress: parseProgress(progress) });
}
export function makeSave(progress: SavedProgress, now = new Date()): SaveDocument {
  return parseSave({ version: SAVE_VERSION, savedAt: now.toISOString(), progress });
}
export function parseBackup(text: string): SaveDocument {
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) throw new Error("Backup exceeds 1 MB");
  return parseSave(JSON.parse(text) as unknown);
}

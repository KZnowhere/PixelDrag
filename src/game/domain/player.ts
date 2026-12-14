import type {WalletLedger} from "./economy/ledger";
import type {PendingRace} from "./economy/pendingRace";
import {emptyProgression,type PlayerProgression} from "./progression";

/** Local player identity and progression data; no browser or rendering dependencies. */
import { STARTING_CREDITS } from "./economy/wallet";
export { STARTING_CREDITS } from "./economy/wallet";
export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 24;

export interface PlayerStats {
  readonly racesCompleted: number;
  readonly wins: number;
  readonly losses: number;
  readonly bestQuarterMileMs: number | null;
  readonly totalDistanceM: number;
}

export interface PlayerProfile {
  readonly id: string;
  readonly name: string;
  readonly level: number;
  readonly xp: number;
  readonly credits: number;
  readonly stats: PlayerStats;
  readonly progression?: PlayerProgression;
  readonly ledger?: WalletLedger;
  readonly pendingRace?: PendingRace;
}

export function normalizePlayerName(value: string): string {
  const name = value.normalize("NFC").trim().replace(/ +/g, " ");
  const length = [...name].length;
  if (length < MIN_NAME_LENGTH || length > MAX_NAME_LENGTH ||
      !/^[\p{L}\p{M}\p{N} _-]+$/u.test(name) || !/[\p{L}\p{N}]/u.test(name)) {
    throw new RangeError("Use 2–24 characters: letters, numbers, spaces, underscores or hyphens.");
  }
  return name;
}

export function createPlayerProfile(id: string, name: string): PlayerProfile {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new RangeError("Invalid player UUID");
  }
  return Object.freeze({
    id: id.toLowerCase(), name: normalizePlayerName(name), level: 1, xp: 0, credits: STARTING_CREDITS,
    progression: emptyProgression(),
    stats: Object.freeze({ racesCompleted: 0, wins: 0, losses: 0, bestQuarterMileMs: null, totalDistanceM: 0 }),
  });
}

export function renamePlayer(profile: PlayerProfile, value: string): PlayerProfile {
  const name = normalizePlayerName(value);
  return name === profile.name ? profile : Object.freeze({ ...profile, name });
}

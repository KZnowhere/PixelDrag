import { parseBody } from "./body/fitment";
import type { BodySetup } from "./body/catalog";
import { parseRims, type WheelSetup } from "./parts/wheels";
import { resolveDifficulty, type DifficultyLevel } from "./ai/difficulty";
import { rivalById } from "./career";
import { parseBracket, cupById, type Bracket, type CupResult } from "./cup";
import { parseTune, type Tune } from "./tuning";
import { validateInstalled } from "./store";
import { parseStyle, type Style } from "./workshop";
import { kairoId } from "../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { packageVehicleRegistry } from "./vehicles/catalog";
import { isRetiredPrototypeId } from "./vehicles/retiredIds";
import { conversionComponents } from "./vehicles/fitment";
import type { VehicleConfiguration } from "./vehicles/definitions";
import { resolveRaceDistance, type RaceDistanceId } from "./racing/distances";
import { resolveTrack, type TrackId } from "./racing/tracks";

export interface OwnedVehicle {
  readonly tune?: Tune;
  readonly installed?: readonly string[];
  readonly style?: Style;
  readonly body?: BodySetup;
  readonly rims?: WheelSetup;
  readonly id: string;
  readonly configuration: VehicleConfiguration;
}
export interface OwnedPart {
  readonly id: string;
  readonly partId: string;
  readonly quantity: number;
}
export interface SavedBuild {
  readonly id: string;
  readonly vehicleId: string;
  readonly configuration: VehicleConfiguration;
}
export interface TuningPreset {
  readonly id: string;
  readonly vehicleId: string;
  readonly name: string;
  readonly values: Readonly<Record<string, number>>;
}
export interface RaceRecord {
  readonly rival?: string;
  readonly won?: boolean;
  readonly difficulty?: DifficultyLevel;
  readonly cupId?: string;
  readonly round?: number;
  readonly xp?: number;
  readonly reward?: number;
  readonly prize?: number;
  readonly bonus?: number;
  readonly unpaid?: true;
  readonly id: string;
  readonly vehicleId: string;
  readonly trackId: TrackId;
  readonly distanceId: RaceDistanceId;
  readonly rtMs: number;
  readonly etMs: number;
  readonly trapMps: number;
  readonly completedAt: string;
}
export interface PlayerProgression {
  readonly version: 1;
  readonly avatar: string | null;
  readonly createdAt: string | null;
  readonly lastPlayedAt: string | null;
  readonly reputation: number;
  readonly bracket?: Bracket;
  readonly cupHistory?: readonly CupResult[];
  readonly vehicles: readonly OwnedVehicle[];
  readonly parts: readonly OwnedPart[];
  readonly activeVehicleId: string | null;
  readonly builds: readonly SavedBuild[];
  readonly tuningPresets: readonly TuningPreset[];
  readonly raceHistory: readonly RaceRecord[];
  readonly achievements: readonly string[];
  readonly unlocks: readonly string[];
}
const obj = (x: unknown): Record<string, unknown> => {
  if (!x || typeof x !== "object" || Array.isArray(x)) throw new Error("Invalid progression object");
  return x as Record<string, unknown>;
};
const id = (x: unknown): string => {
  if (typeof x !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(x))
    throw new Error("Invalid progression ID");
  return x;
};
const number = (x: unknown, min = 0): number => {
  if (typeof x !== "number" || !Number.isFinite(x) || x < min) throw new Error("Invalid progression number");
  return x;
};
const integer = (x: unknown, min = 0) => {
  const n = number(x, min);
  if (!Number.isSafeInteger(n)) throw new Error("Invalid progression integer");
  return n;
};
const date = (x: unknown): string | null => {
  if (x === null) return null;
  if (typeof x !== "string" || !Number.isFinite(Date.parse(x)) || new Date(x).toISOString() !== x)
    throw new Error("Invalid progression date");
  return x;
};
function list<T>(x: unknown, parse: (item: unknown) => T, key: (item: T) => string, max = 500): readonly T[] {
  if (!Array.isArray(x) || x.length > max) throw new Error("Invalid progression collection");
  const items = Array.from(x, parse);
  if (new Set(items.map(key)).size !== items.length) throw new Error("Duplicate progression ID");
  return Object.freeze(items);
}
function configuration(x: unknown): VehicleConfiguration {
  const v = obj(x);
  const c = {
    vehicleId: id(v.vehicleId),
    engineId: id(v.engineId),
    transmissionId: id(v.transmissionId),
    ...(v.layout === undefined ? {} : { layout: v.layout }),
    ...(v.conversionParts === undefined
      ? {}
      : { conversionParts: Object.freeze(list(v.conversionParts, id, (s) => s, 32)) }),
  } as VehicleConfiguration;
  if (isRetiredPrototypeId(c.vehicleId)) {
    // Archived configurations are historical records, not runnable mechanical builds.
    // Verify IDs and shape without resolving a deleted chassis or recalibrating it.
    packageVehicleRegistry.getEngine(c.engineId);
    packageVehicleRegistry.getTransmission(c.transmissionId);
    if (c.layout !== undefined && !["FWD","RWD","AWD"].includes(c.layout))
      throw new Error("Invalid archived drive layout");
    if (c.conversionParts?.some(part => !Object.hasOwn(conversionComponents, part)))
      throw new Error("Invalid archived conversion component");
  } else packageVehicleRegistry.resolveConfiguration(c);
  return Object.freeze(c);
}
/** Historical tuning is retained as bounded finite data. No chassis-dependent
 * ranges can be reconstructed after retirement; archived tunes are never applied. */
function archivedTune(value: unknown): Tune {
  const fields = Object.entries(obj(value));
  if (fields.length > 64) throw new Error("Invalid archived tune");
  return Object.freeze(Object.fromEntries(fields.map(([key, value]) => {
    id(key);
    if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Invalid archived tune");
    return [key, value];
  })));
}
export function emptyProgression(): PlayerProgression {
  return Object.freeze({
    version: 1,
    avatar: null,
    createdAt: null,
    lastPlayedAt: null,
    reputation: 0,
    vehicles: Object.freeze([]),
    parts: Object.freeze([]),
    activeVehicleId: null,
    builds: Object.freeze([]),
    tuningPresets: Object.freeze([]),
    raceHistory: Object.freeze([]),
    achievements: Object.freeze([]),
    unlocks: Object.freeze([]),
  });
}
export function parseProgression(value: unknown): PlayerProgression {
  if (value === undefined) return emptyProgression();
  const p = obj(value);
  if (p.version !== 1) throw new Error("Unsupported progression version");
  const vehicles = list(
    p.vehicles,
    (x) => {
      const v = obj(x);
      const config = configuration(v.configuration);
      return Object.freeze({
        id: id(v.id),
        configuration: config,
        ...(v.tune === undefined
          ? {}
          : {
              tune: isRetiredPrototypeId(config.vehicleId) ? archivedTune(v.tune) : parseTune(
                config,
                v.tune,
                Array.isArray(v.installed) && v.installed.includes("n2o"),
                Array.isArray(v.installed) ? v.installed : [],
              ),
            }),
        ...(v.installed === undefined ? {} : { installed: list(v.installed, id, (s) => s, 48) }),
        ...(v.body === undefined ? {} : { body: parseBody(v.body, config.vehicleId) }),
        ...(v.rims === undefined ? {} : { rims: parseRims(v.rims) }),
        ...(v.style === undefined ? {} : { style: parseStyle(v.style, config.vehicleId === kairoId) }),
      });
    },
    (x) => x.id,
  );
  const owns = (x: unknown) => {
    const v = id(x);
    if (!vehicles.some((item) => item.id === v)) throw new Error("Unowned vehicle reference");
    return v;
  };
  const parts = list(
    p.parts,
    (x) => {
      const v = obj(x);
      return Object.freeze({ id: id(v.id), partId: id(v.partId), quantity: integer(v.quantity, 1) });
    },
    (x) => x.id,
  );
  const builds = list(
    p.builds,
    (x) => {
      const v = obj(x),
        vehicleId = owns(v.vehicleId),
        c = configuration(v.configuration);
      if (c.vehicleId !== vehicles.find((item) => item.id === vehicleId)!.configuration.vehicleId)
        throw new Error("Build chassis mismatch");
      return Object.freeze({ id: id(v.id), vehicleId, configuration: c });
    },
    (x) => x.id,
  );
  const tuningPresets = list(
    p.tuningPresets,
    (x) => {
      const v = obj(x),
        values = obj(v.values);
      if (
        typeof v.name !== "string" ||
        !v.name.trim() ||
        v.name.length > 80 ||
        Object.keys(values).length > 64
      )
        throw new Error("Invalid tuning preset");
      const entries = Object.entries(values).map(([k, n]) => {
        id(k);
        if (typeof n !== "number" || !Number.isFinite(n)) throw new Error("Invalid tuning value");
        return [k, n] as const;
      });
      return Object.freeze({
        id: id(v.id),
        vehicleId: owns(v.vehicleId),
        name: v.name,
        values: Object.freeze(Object.fromEntries(entries)),
      });
    },
    (x) => x.id,
  );
  const raceHistory = list(
    p.raceHistory,
    (x) => {
      const v = obj(x),
        trackId = id(v.trackId) as TrackId,
        distanceId = id(v.distanceId) as RaceDistanceId;
      resolveTrack(trackId);
      resolveRaceDistance(distanceId);
      const completedAt = date(v.completedAt);
      if (v.won !== undefined && typeof v.won !== "boolean") throw Error("Invalid race outcome");
      if (!completedAt) throw new Error("Missing race date");
      return Object.freeze({
        id: id(v.id),
        vehicleId: id(v.vehicleId),
        trackId,
        distanceId,
        ...(v.difficulty === undefined
          ? {}
          : { difficulty: resolveDifficulty(integer(v.difficulty) as DifficultyLevel).level }),
        ...(v.cupId === undefined ? {} : { cupId: id(v.cupId), round: integer(v.round) }),
        ...(v.xp === undefined
          ? {}
          : {
              xp: integer(v.xp),
              reward: integer(v.reward),
              prize: integer(v.prize),
              bonus: integer(v.bonus),
            }),
        ...(v.unpaid === true ? { unpaid: true as const } : {}),
        ...(v.won === undefined ? {} : { won: v.won }),
        ...(v.rival === undefined ? {} : { rival: rivalById(id(v.rival)).id }),
        rtMs: number(v.rtMs),
        etMs: number(v.etMs, Number.MIN_VALUE),
        trapMps: number(v.trapMps),
        completedAt,
      });
    },
    (x) => x.id,
    1000,
  );
  const createdAt = date(p.createdAt),
    lastPlayedAt = date(p.lastPlayedAt);
  if (createdAt && lastPlayedAt && lastPlayedAt < createdAt) throw new Error("Invalid profile chronology");
  const parsed: PlayerProgression = Object.freeze({
    version: 1,
    avatar: p.avatar === null ? null : id(p.avatar),
    createdAt,
    lastPlayedAt,
    reputation: integer(p.reputation),
    ...(p.cupHistory === undefined
      ? {}
      : {
          cupHistory: list(
            p.cupHistory,
            (x) => {
              const entry = obj(x),
                wins = integer(entry.wins);
              if (wins > 3) throw Error("Invalid wins");
              return { id: id(entry.id), cup: cupById(id(entry.cup)).id, wins };
            },
            (x) => x.id,
            50,
          ),
        }),
    vehicles,
    parts,
    activeVehicleId: p.activeVehicleId === null ? null : owns(p.activeVehicleId),
    builds,
    tuningPresets,
    raceHistory,
    achievements: list(p.achievements, id, (s) => s),
    unlocks: list(p.unlocks, id, (s) => s),
  });
  validateInstalled(parsed);
  if (p.bracket !== undefined) {
    const bracket = parseBracket(p.bracket, parsed);
    if (parsed.cupHistory?.some((h) => h.id === bracket.id)) throw Error("Cup already ended");
    return Object.freeze({ ...parsed, bracket });
  }
  return parsed;
}

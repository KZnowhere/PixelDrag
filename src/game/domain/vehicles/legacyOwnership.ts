import type { OwnedVehicle, PlayerProgression } from "../progression";
import { assertNewOwnership, playableCatalog, type CatalogAvailability } from "./availability";

/** Versioned, derived compatibility policy. Not a new serialized save field.
 * An archive is existing ownership whose model cannot be played in this catalog.
 * Never change persisted model IDs, active ownership IDs, builds or event records here.
 */
export const VEHICLE_SAVE_POLICY_VERSION = 1 as const;
export function projectVehicleOwnership(p?: PlayerProgression, availability = playableCatalog) {
  const vehicles = p?.vehicles ?? [];
  const playable = Object.freeze(vehicles.filter(v => availability.has(v.configuration.vehicleId)));
  const archived = Object.freeze(vehicles.filter(v => !availability.has(v.configuration.vehicleId)));
  const archivedIds = new Set(archived.map(v => v.id));
  const preferred = playable.find(v => v.id === p?.activeVehicleId);
  const bracket = p?.bracket;
  return Object.freeze({
    policyVersion: VEHICLE_SAVE_POLICY_VERSION,
    playable,
    archived,
    archivedBuilds: Object.freeze((p?.builds ?? []).filter(b => archivedIds.has(b.vehicleId))),
    archivedPresets: Object.freeze((p?.tuningPresets ?? []).filter(t => archivedIds.has(t.vehicleId))),
    savedActiveId: p?.activeVehicleId ?? null,
    preferredPlayableId: preferred?.id ?? playable[0]?.id ?? null,
    blockedEvent: !!bracket && (!playable.some(v => v.id === bracket.owner) ||
      bracket.field.some(o => !availability.has(o.vehicle))),
  });
}
export function choosePlayableModel(p: PlayerProgression | undefined, preferred: string | null | undefined,
  availability: CatalogAvailability = playableCatalog): string | null {
  const { playable } = projectVehicleOwnership(p, availability);
  const selected = playable.find(v => v.id === p?.activeVehicleId);
  if (selected) return selected.configuration.vehicleId;
  if (preferred && playable.some(v => v.configuration.vehicleId === preferred)) return preferred;
  if (playable.length) return playable[0].configuration.vehicleId;
  return availability.fixtures ? (preferred && availability.has(preferred) ? preferred :
    availability.listVehicles()[0]?.id ?? null) : null;
}

// Parsed saves have a known schema. Compare property values independently of JSON key order.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return "{" + Object.keys(record).filter(key => record[key] !== undefined).sort()
      .map(key => JSON.stringify(key) + ":" + canonical(record[key])).join(",") + "}";
  }
  return JSON.stringify(value) ?? "null";
}
function preserveRows<T extends { readonly id: string }>(before: readonly T[], after: readonly T[], label: string) {
  for (const old of before) {
    const next = after.find(row => row.id === old.id);
    if (!next || canonical(old) !== canonical(next))
      throw new Error("Restore or edit would remove or change archived " + label + ": " + old.id);
  }
}
export type OwnershipWriteMode = "normal" | "recovery";
/** Enforce at both runtime edits and repository writes. Explicit recovery may add
 * previously saved unavailable models, but cannot overwrite or drop existing archive data.
 * This is not an anti-tamper mechanism for user-controlled local storage.
 */
export function assertLegacyOwnershipPreserved(previous: PlayerProgression | undefined,
  next: PlayerProgression, availability: CatalogAvailability = playableCatalog,
  mode: OwnershipWriteMode = "normal") {
  if (mode === "normal") assertNewOwnership(previous, next, availability);
  const before = projectVehicleOwnership(previous, availability);
  const after = projectVehicleOwnership(next, availability);
  preserveRows<OwnedVehicle>(before.archived, after.archived, "vehicle");
  preserveRows(before.archivedBuilds, after.archivedBuilds, "build");
  preserveRows(before.archivedPresets, after.archivedPresets, "tuning preset");
  if (mode === "normal" && (before.archivedBuilds.length !== after.archivedBuilds.length ||
      before.archivedPresets.length !== after.archivedPresets.length))
    throw new Error("Archived builds and tuning presets are read-only");
}

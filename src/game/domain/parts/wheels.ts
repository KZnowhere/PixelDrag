/** Finish keys only. Palettes and artwork are separate from part identity. */
export const wheelFinishIds = Object.freeze([
  "racing-silver", "titanium-silver", "bronze", "dark-bronze", "gunmetal", "matte-black",
  "gloss-black", "satin-black", "racing-white", "champagne-gold", "metallic-red", "metallic-blue",
] as const);
export type WheelFinishId = (typeof wheelFinishIds)[number];

export const wheelClassification = Object.freeze({ kind: "COSMETIC", visual: "rim-appearance" } as const);
export const wheelSlot = "Wheel appearance";

type SpokeProfile = "thick" | "slim" | "sculpted" | "concave" | "rounded" | "ultra-slim";

// Scale relative to the existing visual rim at each axle. Never a physical tire dimension.
const standardFitment = Object.freeze({
  front: Object.freeze({ anchor: "front", diameterScale: 1 }),
  rear: Object.freeze({ anchor: "rear", diameterScale: 1 }),
});

function wheel<Id extends `wheel_${string}`>(
  id: Id, price: number, defaultFinish: WheelFinishId,
  profile: SpokeProfile, groups: number, spokesPerGroup: 1 | 2 = 1,
) {
  return Object.freeze({
    id, ...wheelClassification, slot: wheelSlot, price,
    name: `Wheel ${id.slice(6)}`,
    stat: spokesPerGroup === 2 ? `${groups} × 2 spokes` : `${groups} spokes`,
    availableFinishes: wheelFinishIds, defaultFinish,
    // Paths relative to /assets/wheels, without the PNG extension.
    sprites: Object.freeze({
      master: `${id}/master`, preview: `${id}/preview`, garage: `${id}/garage`,
      gameplay: `${id}/gameplay`, animation: `${id}/animation`,
    }),
    thumbnail: `${id}/thumbnail`,
    render: Object.freeze({ layer: "rim", pivot: "center", profile, groups, spokesPerGroup }),
    fitment: standardFitment,
  } as const);
}

export const wheelCatalog = Object.freeze([
  wheel("wheel_01", 300, "bronze", "thick", 6),
  wheel("wheel_02", 300, "bronze", "slim", 10),
  wheel("wheel_03", 300, "gunmetal", "sculpted", 10),
  // Provisional five-spoke direction. Keep independent of the other profiles.
  wheel("wheel_04", 300, "satin-black", "concave", 5),
  wheel("wheel_05", 300, "racing-silver", "rounded", 6, 2),
  wheel("wheel_06", 300, "titanium-silver", "ultra-slim", 10),
] as const);

export type CosmeticWheel = (typeof wheelCatalog)[number];
export type WheelId = CosmeticWheel["id"];

// Keep the shared registry's strict five-field part schema. Rendering data stays here.
export const wheelParts = Object.freeze(wheelCatalog.map(({ id, slot, name, price, stat }) =>
  Object.freeze({ id, slot, name, price, stat })));

export type Rim = { readonly id: WheelId; readonly finish: WheelFinishId; readonly size: "standard" | "plus" };
export type Axle = "front" | "rear";
export type WheelTarget = Axle | "both";
export type WheelSetup = Readonly<Partial<Record<Axle, Rim>>>;

export function rimSelection(id: WheelId, finish?: WheelFinishId, size: Rim["size"] = "standard"): Rim {
  const wheel = wheelCatalog.find(w => w.id === id);
  if (!wheel || (finish !== undefined && !wheel.availableFinishes.includes(finish)) ||
      (size !== "standard" && size !== "plus")) throw Error("Invalid wheel selection");
  return Object.freeze({ id, finish: finish ?? wheel.defaultFinish, size });
}

/** Pure preview edit. An absent axle falls back to existing hardware and free trim. */
export function selectRims(current: WheelSetup = {}, target: WheelTarget, selection: Rim | null): WheelSetup {
  if (!["front","rear","both"].includes(target)) throw Error("Invalid wheel target");
  const result = { ...current };
  for (const axle of ["front","rear"] as const) {
    if (target !== "both" && target !== axle) continue;
    if (selection) result[axle] = rimSelection(selection.id, selection.finish, selection.size);
    else delete result[axle];
  }
  return Object.freeze(result);
}

/** Optional additive save field. Reject unknown properties, including physical modifiers. */
export function parseRims(value: unknown): WheelSetup {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("Invalid wheel setup");
  let setup: WheelSetup = {};
  for (const [axle, input] of Object.entries(value)) {
    if ((axle !== "front" && axle !== "rear") || !input || typeof input !== "object" || Array.isArray(input) ||
        Object.keys(input).some(k => !["id","finish","size"].includes(k))) throw Error("Invalid wheel setup");
    const rim = input as Rim;
    if (typeof rim.finish !== "string" || typeof rim.size !== "string") throw Error("Invalid wheel setup");
    setup = selectRims(setup, axle, rim);
  }
  return Object.freeze(setup);
}

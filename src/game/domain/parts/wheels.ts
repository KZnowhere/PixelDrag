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
    // Logical asset keys. These are not URLs and do not imply that images are available.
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

import type { ClassifiedPart } from "./registry";

export type EquipmentCategory = "cosmetic" | "performance";
export type InventoryCategory = EquipmentCategory | "unknown";

/** Derived equipment slot; persisted part IDs and legacy catalog slot labels stay stable.
 * Functional parts occupy their performance slot once. Visual binding is not a second item.
 */
export function effectiveSlot(part: Pick<ClassifiedPart, "kind" | "slot">): string {
  return part.kind === "COSMETIC" && part.slot === "Exhaust" ? "Exhaust tip" : part.slot;
}

export function categoryOf(part: Pick<ClassifiedPart, "kind">): EquipmentCategory {
  return part.kind === "COSMETIC" ? "cosmetic" : "performance";
}

export function replaceEquipment(ids: readonly string[], targetId: string,
  resolveSlot: (id: string) => string, removeIfEquipped = false): string[] {
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate installed part");
  const target = resolveSlot(targetId);
  const result = ids.filter(id => resolveSlot(id) !== target);
  if (!removeIfEquipped || !ids.includes(targetId)) result.push(targetId);
  return result;
}

/** Unknown historical inventory references stay visible to recovery, never equipable. */
export function inventoryProjection<T extends { readonly partId: string; readonly quantity: number }>(
  rows: readonly T[], classify: (id: string) => InventoryCategory,
) {
  const cosmetic: T[] = [], performance: T[] = [], unknown: T[] = [];
  for (const row of rows) {
    const kind = classify(row.partId);
    (kind === "cosmetic" ? cosmetic : kind === "performance" ? performance : unknown).push(row);
  }
  return Object.freeze({
    cosmetic: Object.freeze(cosmetic),
    performance: Object.freeze(performance),
    unknown: Object.freeze(unknown),
  });
}

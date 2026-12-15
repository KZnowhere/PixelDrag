/** Pure UI navigation/filter policy. Does not mutate ownership, inventory or saves. */
export const shopTabs = ["Cars", "Performance", "Cosmetics", "Inventory"] as const;
export type ShopTab = (typeof shopTabs)[number];
export function shopTabFromQuery(value: string | null): ShopTab {
  switch (value?.toLowerCase()) {
    case "cars": case "dealer": case "dealership": return "Cars";
    case "cosmetic": case "cosmetics": case "appearance": return "Cosmetics";
    case "inventory": return "Inventory";
    default: return "Performance"; // Includes the legacy ?tab=parts route.
  }
}
export const workshopTabs = ["Overview", "Performance", "Appearance"] as const;
export type WorkshopTab = (typeof workshopTabs)[number];
export function workshopTabFromQuery(value: string | null): WorkshopTab {
  switch (value?.toLowerCase()) {
    case "build": case "performance": return "Performance";
    case "style": case "appearance": return "Appearance";
    case "presets": return "Overview"; // Retired complete-build route.
    default: return "Overview";
  }
}
export type ShopRow = { readonly id: string; readonly slot: string; readonly category: "cosmetic" | "performance"; readonly owned: number };
export function rowsForTab<T extends ShopRow>(rows: readonly T[], tab: ShopTab): T[] {
  if (tab === "Cars") return [];
  return rows.filter(row => tab === "Inventory" ? row.owned > 0 :
    row.category === (tab === "Cosmetics" ? "cosmetic" : "performance"));
}
export function categoryOptions(rows: readonly ShopRow[], tab: ShopTab) {
  return ["All", ...(tab === "Inventory" ? ["Cosmetic", "Performance"] : []),
    ...new Set(rows.map(row => row.slot))];
}
export function rowsForCategory<T extends ShopRow>(rows: readonly T[], filter: string): T[] {
  return rows.filter(row => filter === "All" || row.slot === filter ||
    (filter === "Cosmetic" && row.category === "cosmetic") ||
    (filter === "Performance" && row.category === "performance"));
}

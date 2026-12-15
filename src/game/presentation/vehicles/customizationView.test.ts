import { describe, expect, it } from "vitest";
import { shopTabFromQuery, workshopTabFromQuery, rowsForTab, rowsForCategory, categoryOptions } from "./customizationView";
import { parts, equipmentSlot, partCategory } from "../../domain/store";

const rows = Object.freeze(parts.map(part => Object.freeze({ id: part.id, slot: equipmentSlot(part),
  category: partCategory(part), owned: ["header","titanium","gold"].includes(part.id) ? 1 : 0 })));
describe("CP05 storefront navigation", () => {
  it("retains old shop and garage routes", () => {
    expect(shopTabFromQuery("parts")).toBe("Performance");
    expect(shopTabFromQuery("cosmetics")).toBe("Cosmetics");
    expect(shopTabFromQuery("cars")).toBe("Cars");
    expect(shopTabFromQuery("inventory")).toBe("Inventory");
    expect(workshopTabFromQuery("build")).toBe("Performance");
    expect(workshopTabFromQuery("style")).toBe("Appearance");
    expect(workshopTabFromQuery(null)).toBe("Overview");
    expect(workshopTabFromQuery("presets")).toBe("Overview");
  });
  it("keeps all 47 real catalog parts in disjoint shop sections", () => {
    const cosmetic = rowsForTab(rows,"Cosmetics"), mechanical = rowsForTab(rows,"Performance");
    expect(cosmetic.map(p=>p.id)).toEqual(["titanium"]);
    expect(mechanical).toHaveLength(46);
    expect(mechanical.some(p=>p.id==="gold")).toBe(true);
    expect(new Set([...cosmetic,...mechanical].map(r=>r.id)).size).toBe(47);
    expect(rowsForTab(rows,"Cars")).toEqual([]);
    expect(categoryOptions(cosmetic,"Cosmetics")).toEqual(["All","Exhaust tip"]);
    expect(categoryOptions(mechanical,"Performance")).not.toContain("Exhaust tip");
  });
  it("filters owned stock without changing IDs, counts or order", () => {
    const owned = rowsForTab(rows,"Inventory");
    expect(owned).toHaveLength(3);
    expect(rowsForCategory(owned,"Cosmetic").map(r=>r.id)).toEqual(["titanium"]);
    expect(rowsForCategory(owned,"Exhaust").map(r=>r.id)).toEqual(["header"]);
    expect(rowsForCategory(owned,"Performance").map(r=>r.id)).toEqual(["gold","header"]);
    expect(rowsForCategory(owned,"Tires")).toEqual([]);
    expect(rowsForCategory(rows,"All")).toEqual(rows);
    expect(rows).toHaveLength(47);
  });
});

import { bodyParts } from "../body/catalog";
import { describe, expect, it } from "vitest";
import baseline from "../../../../docs/cp01-parts-preservation.json";
import { parts, partRegistry, compatible, equipmentSlot } from "../store";
import { vehicleRegistry } from "../vehicles/catalog";
import { classifications, createPartRegistry, validateClassification, type Classification } from "./registry";
import { listStyleOptions, parseStyle, styleOptions, truckOptions } from "./style";
import * as workshop from "../workshop";

describe("CP02 part classification and preservation", () => {
  it("preserves every original ID, slot, name, price, stat and classification", () => {
    expect(parts).toHaveLength(47);
    const original = partRegistry.list().slice(0, baseline.parts.length);
    expect(original).toEqual(baseline.parts.map(p => ({
      id: p.id, slot: p.slot, name: p.name, price: p.priceCredits, stat: p.stat,
      ...classifications[p.id as keyof typeof classifications],
    })));
    expect(original.map(p => p.kind)).toEqual(baseline.parts.map(p => p.classification));
    expect(partRegistry.cosmetic().map(p => p.id)).toEqual([
      "titanium", "wheel_01", "wheel_02", "wheel_03", "wheel_04", "wheel_05", "wheel_06", ...bodyParts.map(p => p.id),
    ]);
    expect(partRegistry.performance()).toHaveLength(46);
    expect(partRegistry.performance().filter(p => p.kind === "FUNCTIONAL")).toHaveLength(9);
    expect(Object.isFrozen(partRegistry.list())).toBe(true);
    expect(Object.isFrozen(partRegistry.get("titanium"))).toBe(true);
  });
  it("projects installed IDs without changing order, slots or saved arrays", () => {
    const ids = ["gold", "titanium", "kd-vgt", "front-sport"];
    expect(partRegistry.projectInstalled(ids)).toEqual({
      cosmetic: ["titanium"], performance: ["gold", "kd-vgt", "front-sport"],
    });
    expect(ids).toEqual(["gold", "titanium", "kd-vgt", "front-sport"]);
    expect(partRegistry.get("titanium").slot).toBe("Exhaust");
    expect(partRegistry.get("header").slot).toBe("Exhaust");
    expect(equipmentSlot(parts.find(p => p.id === "titanium")!)).toBe("Exhaust tip");
    expect(equipmentSlot(parts.find(p => p.id === "header")!)).toBe("Exhaust");
    expect(() => partRegistry.projectInstalled(["gold", "gold"])).toThrow("Duplicate");
    expect(() => partRegistry.projectInstalled(["unknown"])).toThrow("Unknown");
  });
  it("fails closed on missing or duplicate classifications, unexpected fields and modifiers", () => {
    const tip = parts.find(p => p.id === "titanium")!;
    const metadata = { titanium: classifications.titanium };
    expect(() => createPartRegistry([tip], {})).toThrow("Unclassified");
    expect(() => createPartRegistry([tip, tip], metadata)).toThrow("Duplicate");
    expect(() => createPartRegistry([], metadata)).toThrow("without part");
    expect(() => createPartRegistry([{ ...tip, massKg: -10 }], metadata)).toThrow("Unexpected");
    expect(() => validateClassification({ kind: "COSMETIC", visual: "exhaust-appearance", torqueNm: 20 })).toThrow("forbidden");
    expect(() => validateClassification({ kind: "COSMETIC", visual: "front-compound" })).toThrow("forbidden");
    expect(() => createPartRegistry([tip], { titanium: { kind: "wrong" } as unknown as Classification })).toThrow("Invalid");
  });
  it("keeps the existing fitment predicate authoritative", () => {
    const pickup = vehicleRegistry.getVehicle("kairo-d300-ec-2026");
    const tip = parts.find(p => p.id === "titanium")!;
    expect(compatible(pickup, tip)).toBe(true);
    expect(partRegistry.get(tip.id).kind).toBe("COSMETIC");
  });
});

describe("CP02 existing style catalog", () => {
  it("preserves all free choices, indexes and public workshop exports", () => {
    expect(styleOptions).toEqual(baseline.styles.generic);
    expect(truckOptions).toEqual(baseline.styles.kairo);
    expect(workshop.styleOptions).toBe(styleOptions);
    expect(workshop.parseStyle).toBe(parseStyle);
    for (const scope of ["generic", "kairo"] as const) {
      const source = scope === "generic" ? styleOptions : truckOptions;
      const entries = listStyleOptions(scope);
      expect(entries).toHaveLength(Object.keys(source).length);
      for (const row of entries) {
        expect(row.acquisition).toBe("free");
        expect(row.choices.map(c => c.name)).toEqual(source[row.field as keyof typeof source]);
        expect(row.choices.map(c => c.index)).toEqual(row.choices.map((_, i) => i));
        expect(Object.isFrozen(row.choices)).toBe(true);
      }
    }
  });
  it("retains model-specific indexes, custom-color sentinel and rejects mechanical fields", () => {
    expect(parseStyle({ paint: 5, pipe: 2, custom: 0x1000000 }, true)).toEqual({ paint: 5, pipe: 2, custom: 0x1000000 });
    expect(listStyleOptions("kairo").find(r => r.field === "custom")?.colorRange).toEqual({ min: 0, max: 0x1000000, paletteSentinel: 0 });
    expect(parseStyle({ custom: 0 }, true)).toEqual({ custom: 0 });
    expect(() => parseStyle({ custom: 1 })).toThrow("Unknown trim");
    expect(() => parseStyle({ pipe: 2 })).toThrow("Unknown trim");
    expect(() => parseStyle({ custom: 0x1000001 }, true)).toThrow("Unknown trim");
    for (const field of ["massKg", "boost", "heightMm", "compound", "frontCompound", "torqueNm"])
      expect(() => parseStyle({ [field]: 1 }, true)).toThrow("Unknown trim");
  });
});

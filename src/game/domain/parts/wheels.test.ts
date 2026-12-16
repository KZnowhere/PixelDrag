import { bodyParts } from "../body/catalog";
import { describe, expect, it } from "vitest";
import { buildLock, cupById, qualifies } from "../cup";
import { rating } from "../performance";
import { emptyProgression, parseProgression, type OwnedVehicle, type PlayerProgression } from "../progression";
import { appearance, equipmentSlot, installed, installedFor, partCategory, partRegistry, parts, projectInventory,
  reserved, wheelOptions } from "../store";
import { calibrate, ranges } from "../tuning";
import { vehicleRegistry } from "../vehicles/catalog";
import { fitted } from "../workshop";
import { ownedMechanicalKey, performancePartIds } from "./mechanical";
import { createPartRegistry, validateClassification } from "./registry";
import { rimSelection, wheelCatalog, wheelClassification, wheelFinishIds, wheelParts } from "./wheels";

const ids = ["wheel_01", "wheel_02", "wheel_03", "wheel_04", "wheel_05", "wheel_06"];
const model = "kairo-d300-ec-2026";
const stock: OwnedVehicle = { id: "truck", configuration: vehicleRegistry.stockConfiguration(model) };
const upgraded: OwnedVehicle = {
  ...stock, installed: ["gold", "radial", "front-sport", "titanium", "kd-vgt", "rally"],
  style: { wheelOverride: 3, paint: 2 }, tune: { front: 200, rear: 190, height: -20 },
};

// An in-memory draft exercises the projection before the store accepts these parts.
function draft(car: OwnedVehicle): PlayerProgression {
  return {
    ...emptyProgression(), activeVehicleId: car.id, vehicles: [car],
    parts: (car.installed ?? []).map(partId => ({ id: "row-" + partId, partId, quantity: 1 })),
  };
}

describe("CW01 cosmetic wheel catalog", () => {
  it("adds six unique cosmetic rows independently of legacy single-slot equipment", () => {
    expect(wheelCatalog.map(w => w.id)).toEqual(ids);
    expect(partRegistry.list().map(p => p.id)).toEqual([...parts.map(p => p.id), ...ids, ...bodyParts.map(p => p.id)]);
    expect(parts).toHaveLength(47);
    expect(parts.some(p => ids.includes(p.id))).toBe(false);
    expect(partRegistry.projectInstalled(ids)).toEqual({ cosmetic: ids, performance: [] });
    for (const w of wheelCatalog) {
      expect(partRegistry.get(w.id)).toEqual({
        id: w.id, kind: "COSMETIC", visual: "rim-appearance", slot: "Wheel appearance",
        name: "Wheel " + w.id.slice(-2), stat: w.stat, price: w.price,
      });
      expect(Number.isSafeInteger(w.price) && w.price > 0).toBe(true);
      expect(partCategory(w)).toBe("cosmetic");
      expect(equipmentSlot(w)).toBe("Wheel appearance");
      expect(Object.isFrozen(w)).toBe(true);
    }
    expect(Object.isFrozen(wheelCatalog)).toBe(true);
    expect(performancePartIds(["gold", "snow", "rose", "radial", "front-sport", ...ids]))
      .toEqual(["gold", "snow", "rose", "radial", "front-sport"]);
  });

  it("keeps finish choices, spoke groups and logical image keys distinct from vehicle dimensions", () => {
    expect(new Set(wheelFinishIds).size).toBe(12);
    expect(wheelCatalog.map(w => w.defaultFinish)).toEqual([
      "bronze", "bronze", "gunmetal", "satin-black", "racing-silver", "titanium-silver",
    ]);
    expect(wheelCatalog.map(w => [w.render.groups, w.render.spokesPerGroup, w.render.profile])).toEqual([
      [6, 1, "thick"], [10, 1, "slim"], [10, 1, "sculpted"],
      [5, 1, "concave"], [6, 2, "rounded"], [10, 1, "ultra-slim"],
    ]);
    for (const w of wheelCatalog) {
      expect(w.availableFinishes).toBe(wheelFinishIds);
      expect(w.availableFinishes).toContain(w.defaultFinish);
      expect(w.thumbnail).toBe(w.id + "/thumbnail");
      expect(Object.keys(w.sprites).sort()).toEqual(["animation", "gameplay", "garage", "master", "preview"]);
      for (const [role, key] of Object.entries(w.sprites)) expect(key).toBe(w.id + "/" + role);
      expect(w.render).toMatchObject({ layer: "rim", pivot: "center" });
      for (const axle of ["front", "rear"] as const)
        expect(w.fitment[axle]).toEqual({ anchor: axle, diameterScale: 1 });
      for (const field of [w.render, w.fitment, w.fitment.front, w.fitment.rear, w.sprites, w.availableFinishes])
        expect(Object.isFrozen(field)).toBe(true);
    }
  });

  it("rejects namespace collisions, bad prices, hardware slots and physical modifiers", () => {
    const row = wheelParts[0];
    const metadata = { [row.id]: wheelClassification };
    expect(() => createPartRegistry([row, row], metadata)).toThrow("Duplicate");
    for (const id of ["wheel_1", "wheel_001", "other_01", "gold"])
      expect(() => createPartRegistry([{ ...row, id }], { [id]: wheelClassification })).toThrow();
    for (const price of [0, -1, 1.5, NaN])
      expect(() => createPartRegistry([{ ...row, price }], metadata)).toThrow();
    for (const slot of ["Wheels", "Tires", "Front tires", "Exhaust"])
      expect(() => createPartRegistry([{ ...row, slot }], metadata)).toThrow("Invalid cosmetic wheel");
    expect(() => createPartRegistry([row], { [row.id]: { kind: "MECHANICAL" } })).toThrow("Invalid cosmetic wheel");
    expect(() => createPartRegistry([{ ...row, inertiaKgM2: 1 }], metadata)).toThrow("Unexpected");
    expect(() => validateClassification({ ...wheelClassification, torqueNm: 10 })).toThrow("forbidden");
    expect(() => validateClassification({ ...wheelClassification, kind: "FUNCTIONAL" })).toThrow("forbidden");
    expect(() => performancePartIds(["wheel_07"])).toThrow("Unknown part");
  });

  it("reads ownership from the profile and equipment from the selected car without writing either", () => {
    const p = draft({ ...upgraded, installed: [...upgraded.installed!, "wheel_05"] });
    const garage = { ...p,
      vehicles: [{...upgraded, rims:{front:rimSelection("wheel_05")}}, { id: "other", configuration: {vehicleId:"prototype-rwd",engineId:"petrol-i6-turbo",transmissionId:"manual-6-sport"} }],
      parts: [...p.parts, { id: "loose", partId: "wheel_03", quantity: 1 }],
    };
    const snapshot = JSON.stringify(garage);
    const options = wheelOptions(garage);
    expect(options.filter(o => o.owned).map(o => o.wheel.id)).toEqual(["wheel_03", "wheel_05"]);
    expect(options.filter(o => o.equipped).map(o => o.wheel.id)).toEqual(["wheel_05"]);
    expect(wheelOptions(garage, "other").some(o => o.equipped)).toBe(false);
    expect(wheelOptions(garage, "other").filter(o => o.owned)).toHaveLength(2);
    expect(installedFor(p.vehicles[0], wheelCatalog[4])?.id).toBe("wheel_05");
    expect(installed(p.vehicles[0], "Wheels")?.id).toBe("gold");
    expect(installed(p.vehicles[0], "Exhaust tip")?.id).toBe("titanium");
    expect(reserved(garage, wheelCatalog[4])).toBe(1);
    expect(projectInventory(garage).cosmetic.map(p => p.partId)).toEqual(["titanium", "wheel_05", "wheel_03"]);
    expect(wheelOptions(parseProgression(draft(upgraded))).some(o => o.owned || o.equipped)).toBe(false);
    expect(wheelOptions(emptyProgression()).some(o => o.owned || o.equipped)).toBe(false);
    expect(JSON.stringify(garage)).toBe(snapshot);
    // An axle selection must never be smuggled into the hardware array.
    expect(() => parseProgression(p)).toThrow("Invalid installation");
  });

  it.each(wheelCatalog)("excludes $id from stock and upgraded mechanical projections", wheel => {
    for (const car of [stock, upgraded]) {
      const before = parseProgression(draft(car));
      const next = { ...car, installed: [...(car.installed ?? []), wheel.id] };
      const after = draft(next);
      expect(ownedMechanicalKey(next)).toBe(ownedMechanicalKey(car));
      expect(buildLock(next)).toBe(buildLock(car));
      expect(qualifies(cupById("stock"), model, after)).toBe(qualifies(cupById("stock"), model, before));
      expect(ranges(car.configuration, false, next.installed)).toEqual(ranges(car.configuration, false, car.installed));
      expect(calibrate(fitted(model, after), next.tune)).toEqual(calibrate(fitted(model, before), car.tune));
      expect(rating(model, after)).toBe(rating(model, before));
      expect(appearance(next)).toEqual(appearance(car));
    }
  });
});

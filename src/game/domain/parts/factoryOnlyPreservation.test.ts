import { describe, expect, it } from "vitest";
import baseline from "../../../../docs/factory-only/fr01-baseline.json";
import cpBaseline from "../../../../docs/cp01-parts-preservation.json";
import { kairoId, kairoPackage } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { acquire, appearance, applyAppearance, catalogParts, compatible, equipRims, partRegistry, parts, previewAppearance, restoreFactoryAppearance, stock, toggle } from "../store";
import { emptyProgression, parseProgression, type PlayerProgression } from "../progression";
import { conversionPreview, fitted, replace } from "../workshop";
import { calibrate } from "../tuning";
import { ownedMechanicalKey } from "./mechanical";
import { listStyleOptions, truckOptions } from "./style";
import { rimSelection, wheelCatalog } from "./wheels";
import { vehicleRegistry } from "../vehicles/catalog";

const factory = () => acquire(emptyProgression(), "truck", kairoId);
const reload = (p: PlayerProgression) => parseProgression(JSON.parse(JSON.stringify(p)));
const item = (id: string) => parts.find(p => p.id === id)!;
const setup = (p: PlayerProgression) => calibrate(fitted(kairoId, p), p.vehicles[0].tune);

describe("FR05 parts preservation without complete vehicle presets", () => {
  it("preserves original catalog rows and classification and the six separate wheel designs", () => {
    // Assert legacy rows by ID; future additive cosmetics need not replace or renumber them.
    for (const row of baseline.parts) {
      expect(parts.find(p => p.id === row.id)).toEqual(row);
      expect(partRegistry.get(row.id).kind).toBe(cpBaseline.parts.find(p => p.id === row.id)!.classification);
    }
    expect(new Set(catalogParts.map(p => p.id)).size).toBe(catalogParts.length);
    for (const wheel of wheelCatalog) {
      expect(partRegistry.get(wheel.id)).toMatchObject({ kind: "COSMETIC", price: 300, slot: "Wheel appearance" });
    }
    expect(wheelCatalog.map(w => w.id)).toEqual(["wheel_01", "wheel_02", "wheel_03", "wheel_04", "wheel_05", "wheel_06"]);
  });

  it("individually fits and removes compatible existing parts in stock and supported converted configurations", () => {
    const chassis = vehicleRegistry.getVehicle(kairoId);
    const configurations = [vehicleRegistry.stockConfiguration(kairoId), ...kairoPackage.compatibleBuilds.map(b => b.configuration)];
    const tested = new Set<string>();
    for (const configuration of configurations) {
      const base = factory();
      const converted = reload(replace(base, { ...base.vehicles[0], configuration }));
      for (const row of baseline.parts) {
        const part = item(row.id);
        if (!compatible(chassis, part, converted.vehicles[0])) continue;
        const owned = stock(converted, part, 1);
        const installed = reload(toggle(owned, owned.vehicles[0], part));
        expect(installed.vehicles[0].installed, part.id).toEqual([part.id]);
        expect(installed.parts).toEqual(owned.parts);
        expect(installed.vehicles[0].configuration).toEqual(converted.vehicles[0].configuration);
        const removed = reload(toggle(installed, installed.vehicles[0], part));
        expect(removed.vehicles[0].installed).toEqual([]);
        expect(removed.parts).toEqual(owned.parts);
        expect(setup(removed)).toEqual(setup(converted));
        tested.add(part.id);
      }
    }
    for (const id of ["kd-vgt", "kd-compound", "kd-clutch", "kd-leaf", "header", "titanium", "trans", "case", "front-radial", "slick", "gold"])
      expect(tested.has(id), id).toBe(true);
  });

  it("retains each legacy free trim index and keeps it independent of installed performance hardware", () => {
    const base = factory();
    const turbo = item("kd-vgt");
    const upgraded = toggle(stock(base, turbo, 1), base.vehicles[0], turbo);
    const tuned = reload(replace(upgraded, { ...upgraded.vehicles[0], tune: { height: -25 } }));
    const original = tuned.vehicles[0];
    const expectedSetup = setup(tuned);
    expect(listStyleOptions("kairo").every(field => field.acquisition === "free" && field.kind === "COSMETIC")).toBe(true);
    for (const [field, labels] of Object.entries(cpBaseline.styles.kairo)) {
      expect(truckOptions[field as keyof typeof truckOptions]).toEqual(labels);
      for (let index = 0; index < labels.length; index++) {
        const draft = { [field]: index };
        const preview = previewAppearance(original, draft);
        const applied = reload(applyAppearance(tuned, original, draft));
        expect(applied.vehicles[0].style).toEqual(preview.style);
        expect(ownedMechanicalKey(applied.vehicles[0])).toBe(ownedMechanicalKey(original));
        expect(setup(applied)).toEqual(expectedSetup);
        expect(applied.parts).toEqual(tuned.parts);
      }
    }
    expect(tuned.vehicles[0]).toEqual(original);
  });

  it("keeps cosmetic exhaust, split rims, carbon hood and functional equipment independent through restore", () => {
    let p: PlayerProgression = factory();
    for (const id of ["header", "gold", "kd-leaf", "front-radial", "slick"]) {
      const part = item(id);
      p = toggle(stock(p, part, 1), p.vehicles[0], part);
    }
    p = reload(replace(p, { ...p.vehicles[0], tune: { height: -30, damping: 5700 } }));
    const performance = p.vehicles[0];
    const mechanical = ownedMechanicalKey(performance);
    const expectedSetup = setup(p);
    const tip = item("titanium");
    p = toggle(stock(p, tip, 1), p.vehicles[0], tip);
    p = stock(stock(p, wheelCatalog[0], 1), wheelCatalog[5], 1);
    const front = rimSelection("wheel_01", "bronze", "plus");
    const rear = rimSelection("wheel_06", "titanium-silver");
    p = equipRims(p, p.vehicles[0], "front", front);
    p = equipRims(p, p.vehicles[0], "rear", rear);
    p = reload(applyAppearance(p, p.vehicles[0], { hood: 1, kit: 2, bar: 1, chute: 1 }));
    expect(appearance(p.vehicles[0])).toMatchObject({ hood: 1, kit: 2, bar: 1, chute: 1, pipe: 1, heightMm: -30, rims: { front, rear } });
    expect(ownedMechanicalKey(p.vehicles[0])).toBe(mechanical);
    expect(setup(p)).toEqual(expectedSetup);
    const restored = reload(restoreFactoryAppearance(p, p.vehicles[0]));
    expect(restored.vehicles[0].installed).toEqual(performance.installed);
    expect(restored.vehicles[0].rims).toBeUndefined();
    expect(restored.vehicles[0].style).toEqual({});
    expect(restored.vehicles[0].tune).toEqual(performance.tune);
    expect(restored.parts).toEqual(p.parts);
    expect(ownedMechanicalKey(restored.vehicles[0])).toBe(mechanical);
    expect(setup(restored)).toEqual(expectedSetup);
  });

  it("retains manual AWD and drag gearbox conversions without a complete build purchase", () => {
    const base = factory();
    const awd = conversionPreview(base.vehicles[0], { layout: "AWD" });
    expect(awd.cost).toBe(5000);
    const converted = reload(replace(base, { ...base.vehicles[0], configuration: awd.configuration }));
    const drag = conversionPreview(converted.vehicles[0], { transmissionId: "kd4-drag" });
    const result = reload(replace(converted, { ...converted.vehicles[0], configuration: drag.configuration }));
    expect(setup(result).powertrain.drive.layout).toBe("AWD");
    expect(setup(result).powertrain.transmission.id).toBe("kd4-drag");
    expect(result.parts).toEqual([]);
    expect(result.vehicles[0].installed).toBeUndefined();
  });
});

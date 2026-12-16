import { bodyParts } from "../body/catalog";
import { describe, expect, it } from "vitest";
import baseline from "../../../../docs/cp01-parts-preservation.json";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { powertrainLibrary } from "../../content/components/library";
import { packageVehicleContent, packageVehicleRegistry, registryForVehicle, vehicleRegistry } from "./catalog";
import { productionCatalog } from "./availability";
import { releaseContentSnapshot } from "./releaseCatalog";
import { conversionComponents } from "./fitment";
import { acquire, appearance, catalogParts, compatible, equipRims, partCategory, partRegistry, parts, stock } from "../store";
import { emptyProgression, parseProgression } from "../progression";
import { fitted } from "../workshop";
import { historicalLoadouts, materializeHistoricalLoadout } from "./historicalLoadouts.testSupport";
import { mechanicalKey } from "../parts/mechanical";
import { rimSelection, wheelCatalog, wheelFinishIds } from "../parts/wheels";

describe("PVR05 independent mechanical and cosmetic content", () => {
  it("preserves canonical component IDs, order, values and conversion prices", () => {
    expect(powertrainLibrary.engines.map(e => e.id)).toEqual(baseline.components.engines);
    expect(powertrainLibrary.transmissions.map(t => t.id)).toEqual(baseline.components.transmissions);
    expect(packageVehicleRegistry.listEngines()).toEqual(vehicleRegistry.listEngines());
    expect(packageVehicleRegistry.listTransmissions()).toEqual(vehicleRegistry.listTransmissions());
    expect(conversionComponents).toEqual(baseline.components.conversionComponentsCredits);
  });

  it("routes every registered model through package content and preserves release snapshots", () => {
    for (const pkg of packageVehicleContent.listPackages()) {
      expect(registryForVehicle(pkg.chassis.id)).toBe(packageVehicleRegistry);
      expect(releaseContentSnapshot(pkg)).toBe(releaseContentSnapshot(pkg, vehicleRegistry));
      for (const config of [packageVehicleRegistry.stockConfiguration(pkg.chassis.id), ...pkg.compatibleBuilds.map(b => b.configuration)])
        expect(packageVehicleRegistry.resolveConfiguration(config)).toEqual(vehicleRegistry.resolveConfiguration(config));
    }
  });

  it("keeps the original parts plus all six independently developed cosmetic wheels", () => {
    expect(parts.map(p => ({ id: p.id, slot: p.slot, name: p.name, priceCredits: p.price, stat: p.stat })))
      .toEqual(baseline.parts.map(({ id, slot, name, priceCredits, stat }) => ({ id, slot, name, priceCredits, stat })));
    expect(catalogParts).toHaveLength(baseline.parts.length + wheelCatalog.length + bodyParts.length);
    expect(wheelCatalog.map(w => w.id)).toEqual(["wheel_01","wheel_02","wheel_03","wheel_04","wheel_05","wheel_06"]);
    expect(wheelFinishIds).toHaveLength(12);
    for (const w of wheelCatalog) {
      expect(partRegistry.get(w.id).kind).toBe("COSMETIC");
      expect(partCategory(w)).toBe("cosmetic");
      expect(w.price).toBe(300);
    }
    for (const id of ["gold","snow","rose"])
      expect(partRegistry.get(id).kind).toBe("FUNCTIONAL");
  });

  it("retains all factory and historical tuned Kairo loadouts and actual compatibility restrictions", () => {
    const garage = acquire(emptyProgression(), "truck", kairoId, productionCatalog);
    for (const recipe of historicalLoadouts) {
      const plan = materializeHistoricalLoadout(garage, "truck", recipe);
      const saved = parseProgression(JSON.parse(JSON.stringify(plan.next)));
      expect(fitted(kairoId, saved)).toEqual(fitted(kairoId, plan.next));
      expect(saved.vehicles[0].installed).toEqual(plan.car.installed);
      expect(plan.setup.powertrain.engine.id).toBe(packageVehicleRegistry.getVehicle(kairoId).stockEngineId);
    }
    const chassis = packageVehicleRegistry.getVehicle(kairoId);
    const item = (id: string) => parts.find(p => p.id === id)!;
    expect(compatible(chassis, item("kd-vgt"))).toBe(true);
    expect(compatible(chassis, item("front-sport"))).toBe(true);
    expect(compatible(chassis, item("blower"))).toBe(false);
    expect(compatible(chassis, item("n2o"))).toBe(false);
    expect(compatible(chassis, item("stall"))).toBe(false);
  });

  it("keeps split axle cosmetic changes out of mechanical setup and saved part identities", () => {
    const base = acquire(emptyProgression(), "truck", kairoId, productionCatalog);
    const original = base.vehicles[0];
    const setup = fitted(kairoId, base);
    for (const w of wheelCatalog) {
      const garage = stock(base, w, 1);
      const front = rimSelection(w.id, "metallic-blue", "plus");
      const rear = rimSelection(w.id, "bronze");
      const first = equipRims(garage, original, "front", front, productionCatalog);
      const both = equipRims(first, first.vehicles[0], "rear", rear, productionCatalog);
      const saved = parseProgression(JSON.parse(JSON.stringify(both)));
      const car = saved.vehicles[0];
      expect(appearance(car).rims).toEqual({ front, rear });
      expect(mechanicalKey(car.configuration, car.installed, car.tune)).toBe(mechanicalKey(original.configuration, original.installed, original.tune));
      expect(fitted(kairoId, saved)).toEqual(setup);
      expect(saved.parts).toEqual(garage.parts);
    }
  });
});

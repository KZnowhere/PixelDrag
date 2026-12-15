import { expect, it } from "vitest";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { acquire, appearance, applyAppearance, parts, price, restoreFactoryAppearance, stock, toggle } from "../store";
import { emptyProgression, parseProgression } from "../progression";
import { fitted } from "../workshop";
import { ranges } from "../tuning";
import { playableCatalog } from "./availability";
import { vehicleRegistry } from "./catalog";
import { manifests } from "../../presentation/art/manifest";
import { resolveLook, showcaseKey } from "../../presentation/art/visualLayout";

const factory = () => vehicleRegistry.stockConfiguration(kairoId);

it("FR02: acquires one unmodified released D300 at the canonical factory specification", () => {
  const chassis = vehicleRegistry.getVehicle(kairoId);
  expect(playableCatalog.listVehicles().filter(v => v.id === kairoId)).toHaveLength(1);
  expect(price(chassis)).toBe(12500);
  expect(factory()).toEqual({ vehicleId: kairoId, engineId: "kd30-t", transmissionId: "kd6-manual" });
  expect(Object.isFrozen(factory())).toBe(true);
  const garage = acquire(emptyProgression(), "factory-truck", kairoId);
  expect(garage.vehicles).toEqual([{ id: "factory-truck", configuration: factory() }]);
  expect(garage.activeVehicleId).toBe("factory-truck");
  expect(garage.parts).toEqual([]);
  expect(parseProgression(JSON.parse(JSON.stringify(garage))).vehicles).toEqual(garage.vehicles);
  expect(() => acquire(garage, "duplicate", kairoId)).toThrow(/Already owned/);
});

it("FR02: preserves factory mechanics and tuning bounds independent of reference recipes", () => {
  const garage = acquire(emptyProgression(), "factory-truck", kairoId);
  const setup = fitted(kairoId, garage);
  expect(setup).toEqual(fitted(kairoId));
  expect(setup.powertrain.drive.layout).toBe("RWD");
  expect(setup.powertrain.massKg).toBe(1790);
  expect(setup.powertrain.chassis.wheelbaseM).toBe(3.125);
  expect(setup.powertrain.chassis.centerOfGravityHeightM).toBe(.68);
  expect(setup.powertrain.transmission.forwardRatios).toEqual([4.508, 2.449, 1.474, 1, .726, .578]);
  expect(setup.powertrain.transmission.finalDriveRatio).toBe(3.727);
  expect(setup.frontTire).toMatchObject({ compound: "street", rimInches: 15, widthMm: 215, aspectRatio: .70, pressureKpa: 205 });
  expect(setup.rearTire).toEqual(setup.frontTire);
  expect(setup.suspension).toMatchObject({ springRateNm: 73500, dampingNsM: 5200, frontBrakeFraction: .69, maxBrakeTorqueNm: 7050 });
  expect(ranges(factory()).find(rule => rule.key === "height")).toMatchObject({ min: -45, max: 30, step: 1, base: 0 });
});

it("FR02: uses identical factory visuals for the dealership and new owned truck", () => {
  const car = acquire(emptyProgression(), "factory-truck", kairoId).vehicles[0];
  const manifest = manifests[kairoId];
  const showroom = resolveLook(manifest, {});
  const owned = resolveLook(manifest, appearance(car));
  expect(showcaseKey(manifest, owned, false)).toBe(showcaseKey(manifest, showroom, false));
  expect(owned).toMatchObject({ kit: 0, wing: 0, heightMm: 0, compound: 0, frontCompound: 0 });
});

it("FR02: purchasing a factory truck does not fit already-owned parts; appearance restore preserves manual upgrades", () => {
  const turbo = parts.find(part => part.id === "kd-vgt")!;
  const inventory = stock(emptyProgression(), turbo, 1);
  const garage = acquire(inventory, "factory-truck", kairoId);
  expect(garage.parts).toEqual(inventory.parts);
  expect(garage.vehicles[0].installed).toBeUndefined();
  const fittedGarage = toggle(garage, garage.vehicles[0], turbo);
  const painted = applyAppearance(fittedGarage, fittedGarage.vehicles[0], { hood: 1, kit: 2 });
  const tuned = parseProgression({ ...painted, vehicles: painted.vehicles.map(car => ({ ...car, tune: { height: -28 } })) });
  const restored = restoreFactoryAppearance(tuned, tuned.vehicles[0]);
  expect(restored.vehicles[0]).toMatchObject({ configuration: factory(), installed: ["kd-vgt"], tune: { height: -28 }, style: {} });
  expect(restored.parts).toEqual(tuned.parts);
  expect(fitted(kairoId, restored)).toEqual(fitted(kairoId, tuned));
  expect(factory()).toEqual({ vehicleId: kairoId, engineId: "kd30-t", transmissionId: "kd6-manual" });
});

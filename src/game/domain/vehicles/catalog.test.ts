import { describe, expect, it } from "vitest";
import { createVehicleRegistry, vehicleRegistry, validateChassis, validateEngine, validateTransmission } from "./catalog";

import { registryInputs, releasedChassis } from "./registryTestInputs";
import { retiredPrototypeIds } from "./retiredIds";

describe("V01 vehicle catalog", () => {
  it("resolves independent stock vehicles and excludes retired IDs", () => {
    const cars = vehicleRegistry.listVehicles();
    expect(cars.map(v=>v.id)).toEqual([releasedChassis.id]);
    for(const id of retiredPrototypeIds) expect(()=>vehicleRegistry.getVehicle(id)).toThrow();
    for (const car of cars) {
      const stock = vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(car.id));
      expect(stock.chassis).toBe(car);
      expect(stock.engine.id).toBe(car.stockEngineId);
      expect(stock.transmission.id).toBe(car.stockTransmissionId);
    }
    expect(vehicleRegistry.getVehicle(releasedChassis.id).massKg).toBe(releasedChassis.massKg);
  });
  it("rejects chassis layouts unavailable on the platform", () => {
    expect(() => validateChassis({ ...releasedChassis, platformId: "sport", drivetrain:"FWD", frontDriveFraction:1 })).toThrow(/platform/);
  });
  it("supports diesel and petrol without claiming simulated outputs", () => {
    expect(vehicleRegistry.getEngine("diesel-i4-turbo").fuel).toBe("diesel");
    expect(vehicleRegistry.getEngine("petrol-i4-na").displacementM3 * 1000).toBeCloseTo(1.6);
  });
  it("rejects unknown IDs and non-stock component combinations", () => {
    expect(() => vehicleRegistry.getVehicle("unknown")).toThrow(RangeError);
    expect(() => vehicleRegistry.resolveConfiguration({ ...vehicleRegistry.stockConfiguration(releasedChassis.id), engineId: "petrol-i4-na" })).toThrow(RangeError);
  });
  it("rejects duplicate identifiers and dangling references", () => {
    expect(() => createVehicleRegistry({ ...registryInputs, engines: [...registryInputs.engines, registryInputs.engines[0]] })).toThrow(/Duplicate/);
    expect(() => createVehicleRegistry({ ...registryInputs, transmissions: [] })).toThrow(/Missing stock/);
    expect(createVehicleRegistry({ ...registryInputs, vehicles: [] }).listVehicles()).toEqual([]);
  });
  it("copies registry values and nested ratios", () => {
    const ratios = [3, 2, 1];
    const source = { ...registryInputs.transmissions[0], forwardRatios: ratios };
    const registry = createVehicleRegistry({ ...registryInputs, transmissions: [source, ...registryInputs.transmissions.slice(1)] });
    ratios[0] = 99;
    expect(registry.getTransmission(source.id).forwardRatios[0]).toBe(3);
    expect(Object.isFrozen(registry.getTransmission(source.id).forwardRatios)).toBe(true);
    expect(Object.isFrozen(registry.listVehicles()[0])).toBe(true);
  });
  it.each([{ displacementM3: 0 }, { idleRpm: 8000 }, { limiterRpm: 1 }, { cylinders: 1.5 }])("rejects invalid engine patch %j", patch => {
    expect(() => validateEngine({ ...registryInputs.engines[0], ...patch })).toThrow(RangeError);
  });
  it.each([{ forwardRatios: [1, 2] }, { forwardRatios: [3, 0] }, { forwardRatios: [] }, { reverseRatio: 2 }, { finalDriveRatio: Infinity }])("rejects invalid transmission patch %j", patch => {
    expect(() => validateTransmission({ ...registryInputs.transmissions[0], ...patch })).toThrow(RangeError);
  });
  it.each([{ frontDriveFraction: .5 }, { frontMassFraction: 1 }, { frontOverhangM: 9 }, { centerOfGravityHeightM: 10 }, { frontalAreaM2: 99 }, { rearTireRadiusM: NaN }])("rejects invalid chassis patch %j", patch => {
    expect(() => validateChassis({ ...registryInputs.vehicles[0], ...patch })).toThrow(RangeError);
  });
});

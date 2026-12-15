import { describe, expect, it } from "vitest";
import { vehicleRegistry } from "../domain/vehicles/catalog";
import { kairoId } from "../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { toVisualState } from "./contracts";
import { projectVehicle } from "./placeholderGeometry";
describe("renderer boundary", () => {
  const snapshot = Object.freeze({ distanceM: 2, speedMps: 12 });
  const vehicle = vehicleRegistry.getVehicle(kairoId);
  const state = toVisualState(vehicle, snapshot);
  it("maps physical visual data without leaking engine, mass or transmission data", () => {
    expect(state).toEqual({ vehicleId: vehicle.id, visualAssetId: vehicle.visualAssetId, bodyStyle: vehicle.bodyStyle,
      lengthM: vehicle.lengthM, heightM: vehicle.heightM, wheelbaseM: vehicle.wheelbaseM, frontOverhangM: vehicle.frontOverhangM,
      frontTireRadiusM: vehicle.frontTireRadiusM, rearTireRadiusM: vehicle.rearTireRadiusM, distanceM: 2, speedMps: 12 });
  });
  it("preserves wheelbase and travel distance across scales", () => {
    const small = projectVehicle(state, 0, 10), large = projectVehicle(state, 0, 20);
    expect(small.frontAxleX - small.rearAxleX).toBeCloseTo(vehicle.wheelbaseM * 10);
    expect(large.frontAxleX - large.rearAxleX).toBeCloseTo(vehicle.wheelbaseM * 20);
    expect(large.x).toBe(2 * small.x);
    expect(snapshot.distanceM).toBe(2);
  });
  it("projects all chassis with correct axle ordering, overhang and radii", () => {
    for (const car of vehicleRegistry.listVehicles()) {
      const p = projectVehicle(toVisualState(car, snapshot), 100, 40);
      expect(p.frontAxleX).toBeGreaterThan(p.rearAxleX);
      expect(p.frontAxleX - p.rearAxleX).toBeCloseTo(car.wheelbaseM * 40);
      expect(p.x + p.length - p.frontAxleX).toBeCloseTo(car.frontOverhangM * 40);
      expect(p.rearRadius).toBeCloseTo(car.rearTireRadiusM * 40);
      expect(p.height).toBeCloseTo(car.heightM * 40);
    }
  });
  it("rejects invalid display scale", () => expect(() => projectVehicle(state, 0, 0)).toThrow(RangeError));
});

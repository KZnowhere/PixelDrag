import { describe, expect, it } from "vitest";
import { prototypeVehicle } from "../domain/vehicle";
import { toVisualState } from "./contracts";
import { projectVehicle } from "./placeholderGeometry";

describe("renderer boundary", () => {
  const snapshot = Object.freeze({ distanceM: 2, speedMps: 12 });
  const state = toVisualState(prototypeVehicle, snapshot);
  it("maps only renderer-neutral values", () => {
    expect(state).toEqual({ vehicleId: prototypeVehicle.id, lengthM: 4.5, wheelbaseM: 2.6, distanceM: 2, speedMps: 12 });
  });
  it("preserves wheelbase and travel distance across scales", () => {
    const small = projectVehicle(state, 0, 10);
    const large = projectVehicle(state, 0, 20);
    expect(small.frontAxleX - small.rearAxleX).toBeCloseTo(26);
    expect(large.frontAxleX - large.rearAxleX).toBeCloseTo(52);
    expect(large.x).toBe(2 * small.x);
    expect(snapshot.distanceM).toBe(2);
  });
  it("rejects invalid display scale", () => expect(() => projectVehicle(state, 0, 0)).toThrow(RangeError));
});

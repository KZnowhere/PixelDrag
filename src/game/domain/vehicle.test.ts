import { describe, expect, it } from "vitest";
import { prototypeVehicle, validateVehicle } from "./vehicle";

describe("vehicle domain", () => {
  it("accepts the prototype", () => expect(() => validateVehicle(prototypeVehicle)).not.toThrow());
  it.each([0, -1, Infinity, NaN])("rejects invalid mass %s", massKg => {
    expect(() => validateVehicle({ ...prototypeVehicle, massKg })).toThrow(RangeError);
  });
  it("rejects wheelbase greater than length", () => {
    expect(() => validateVehicle({ ...prototypeVehicle, wheelbaseM: 6 })).toThrow(RangeError);
  });
  it("rejects an empty id", () => {
    expect(() => validateVehicle({ ...prototypeVehicle, id: " " })).toThrow(RangeError);
  });
});

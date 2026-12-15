import { describe, expect, it } from "vitest";
import { validateVehicle, type VehicleDefinition } from "./vehicle";
const example: VehicleDefinition = {id:"validation-example",lengthM:4,wheelbaseM:2.5,massKg:1100,drivetrain:"FWD"};

describe("vehicle domain", () => {
  it("accepts valid physical dimensions", () => expect(() => validateVehicle(example)).not.toThrow());
  it.each([0, -1, Infinity, NaN])("rejects invalid mass %s", massKg => {
    expect(() => validateVehicle({ ...example, massKg })).toThrow(RangeError);
  });
  it("rejects wheelbase greater than length", () => {
    expect(() => validateVehicle({ ...example, wheelbaseM: 6 })).toThrow(RangeError);
  });
  it("rejects an empty id", () => {
    expect(() => validateVehicle({ ...example, id: " " })).toThrow(RangeError);
  });
});

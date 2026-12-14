import { it, expect } from "vitest";
import { wheelStep, smokeAt } from "./motion";
import { coldAxle } from "../../domain/physics/tire";
it("integrates each axle even at zero road speed and ignores locked tires", () => {
  const a = { ...coldAxle(20), omega: 46, slip: 1, slipPowerW: 3000 };
  expect(wheelStep(0, a.omega, 1 / 60)).toBeCloseTo(46 / 60);
  expect(wheelStep(0, 0, 1 / 60)).toEqual(0);
  expect(smokeAt(a)).toBe(true);
  expect(smokeAt({ ...a, omega: 0 })).toBe(false);
  expect(smokeAt({ ...a, slip: -1 })).toBe(false);
});

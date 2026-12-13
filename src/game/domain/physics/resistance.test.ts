import { it, expect } from "vitest";
import { resistanceN, dryStrip } from "./resistance";
it("opposes signed motion with quadratic aerodynamic drag and load-based rolling resistance", () => {
  const dragOnly = { ...dryStrip, rollingCoefficient: 0 };
  expect(resistanceN(60, 1000, .65, dragOnly)).toBeCloseTo(4 * resistanceN(30, 1000, .65, dragOnly));
  expect(resistanceN(-30, 1000, .65, dryStrip)).toBe(-resistanceN(30, 1000, .65, dryStrip));
  expect(resistanceN(30, 1400, .65, dryStrip)).toBeGreaterThan(resistanceN(30, 1000, .65, dryStrip));
  expect(resistanceN(0, 1000, .65, dryStrip)).toBe(0);
});

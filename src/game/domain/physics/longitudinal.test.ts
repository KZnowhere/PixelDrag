import { expect, it } from "vitest";
import { advanceMotion, stationary } from "./longitudinal";
it("integrates measured net force using SI units, including reverse", () => {
  let motion = stationary;
  for (let i = 0; i < 60; i++) motion = advanceMotion(motion, -3000, 1500, 1/60);
  expect(motion.speedMps).toBeCloseTo(-2);
  expect(motion.distanceM).toBeCloseTo(-1);
  expect(() => advanceMotion(motion, 1, 0, .01)).toThrow();
});

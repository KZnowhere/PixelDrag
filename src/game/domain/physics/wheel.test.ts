import { expect, it } from "vitest";
import { advanceWheel, longitudinalSlip } from "./wheel";
it("accelerates each shaft by net torque and never reverses a shaft under braking alone", () => {
  expect(advanceWheel(0, 120, 20, 0, 2, .02)).toBe(1);
  expect(advanceWheel(-1, 0, 0, 1000, 2, .02)).toBe(0);
  expect(longitudinalSlip(100, .3, 30)).toBe(0);
  expect(longitudinalSlip(100, .3, 0)).toBe(1);
});

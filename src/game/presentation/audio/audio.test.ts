import { it, expect } from "vitest";
import { motorTone } from "./audio";
it("uses engine firing frequency, cylinder count and load", () => {
  expect(motorTone(6000, 4, 1).frequency).toBe(200);
  expect(motorTone(3000, 8, 1).frequency).toBe(200);
  expect(motorTone(6000, 8, 1).gain).toBeGreaterThan(motorTone(6000, 8, 0).gain);
});

import { it, expect } from "vitest";
import { dieselPulse, motorTone } from "./audio";
it("uses engine firing frequency, cylinder count and load", () => {
  expect(motorTone(6000, 4, 1).frequency).toBe(200);
  expect(motorTone(3000, 8, 1).frequency).toBe(200);
  expect(motorTone(6000, 8, 1).gain).toBeGreaterThan(motorTone(6000, 8, 0).gain);
});
it("fires twice per revolution and separates diesel load, exhaust and overboost", () => {
  const idle = dieselPulse(750, -28, 0);
  const load = dieselPulse(3600, 450, 1);
  expect(idle.hz).toBe(25);
  expect(load.hz).toBe(120);
  expect(load.knock).toBeGreaterThan(idle.knock);
  expect(load.exhaust).toBeGreaterThan(idle.exhaust);
  expect(dieselPulse(3600, 1630, 1)).toEqual(load);
  expect(dieselPulse(3600, 450, 0).exhaust).toBeLessThan(load.exhaust);
});

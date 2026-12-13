import { expect, it } from "vitest";
import { axleLoads, gravityMps2 } from "./loads";
it("moves load rearward under acceleration, preserves weight and bounds lift-off", () => {
  const get = (a: number) => axleLoads(1200, .55, 2.5, .5, a);
  expect(get(4).rearN - get(0).rearN).toBeCloseTo(960);
  expect(get(-4).frontN).toBeGreaterThan(get(0).frontN);
  for (const a of [-100, -4, 0, 4, 100]) {
    const { frontN, rearN } = get(a);
    expect(Math.min(frontN, rearN)).toBeGreaterThanOrEqual(0);
    expect(frontN + rearN).toBeCloseTo(1200 * gravityMps2);
  }
});

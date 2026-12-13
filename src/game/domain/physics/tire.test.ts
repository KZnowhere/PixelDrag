import { it, expect } from "vitest";
import { coldAxle, contactPatch, gripCoefficient, radiusM, type Tire } from "./tire";
const tire: Tire = { compound: "slick", widthMm: 255, aspectRatio: .4, rimInches: 17, pressureKpa: 205 };
it("bounds contact force and derives heating from dissipated slip work", () => {
  const cold = coldAxle(20);
  const { axle, forceN } = contactPatch(cold, tire, 0, 1200, 2, 5000, 0, 2000, 20, .01);
  expect(forceN).toBe(2000);
  expect(axle.temperatureC).toBeGreaterThan(20);
  expect(axle.slip).toBeGreaterThan(0);
  expect(contactPatch(cold, tire, 0, 1200, 2, 0, 0, 2000, 20, .01).axle).toEqual(cold);
  expect(radiusM({ ...tire, rimInches: 18 })).toBeGreaterThan(radiusM(tire));
  const ideal = gripCoefficient(tire, { ...cold, temperatureC: 83 }, 5000);
  for (const temperatureC of [15, 125]) expect(gripCoefficient(tire, { ...cold, temperatureC }, 5000)).toBeLessThan(ideal);
});

it("R04 surface temperature changes thermal exchange without inventing slip work or wear",()=>{
  const cold=coldAxle(20);
  const baseline=contactPatch(cold,tire,0,1200,2,0,0,2000,20,.01).axle;
  const warm=contactPatch(cold,tire,0,1200,2,0,0,2000,20,.01,50).axle;
  const cool=contactPatch(cold,tire,0,1200,2,0,0,2000,20,.01,5).axle;
  expect(warm.temperatureC).toBeGreaterThan(baseline.temperatureC);
  expect(cool.temperatureC).toBeLessThan(baseline.temperatureC);
  expect(warm.slipPowerW).toBe(0);expect(warm.wear).toBe(0);
  expect(cool.slipPowerW).toBe(0);expect(cool.wear).toBe(0);
});

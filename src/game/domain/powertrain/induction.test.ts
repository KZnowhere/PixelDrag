import { expect, it } from "vitest";
import { vehicleRegistry } from "../vehicles/catalog";
import { chargeFactor, inductionResponse, manifoldTargetPa, spoolBoostPa, stockEcu, validateEcu } from "./induction";
import { idleEngine, stepEngine } from "./engine";

const turbo = vehicleRegistry.getEngine("petrol-i6-turbo");
it("builds bounded pressure under load and vents after lift for every induction type", () => {
  for (const induction of Object.keys(inductionResponse) as (keyof typeof inductionResponse)[]) {
    const engine = { ...turbo, induction };
    const target = manifoldTargetPa(engine, 5000, 1, engine.maxBoostPa);
    const boost = spoolBoostPa(engine, 0, target, .05);
    if (induction === "naturally-aspirated") expect(boost).toBe(0);
    else {
      expect(boost).toBeGreaterThan(0);
      expect(boost).toBeLessThan(target);
      expect(spoolBoostPa(engine, boost, 0, .05)).toBeLessThan(boost);
    }
  }
});
it("ties charging, mixture and timing calibration to actual crank torque", () => {
  const ecu = stockEcu(turbo);
  const baseline = chargeFactor(turbo, ecu, 4000, 0);
  expect(baseline).toBeCloseTo(1);
  expect(chargeFactor(turbo, ecu, 4000, 80000)).toBeGreaterThan(baseline);
  expect(chargeFactor(turbo, { ...ecu, fuelLambda: [1.3, 1.3, 1.3] }, 4000, 0)).toBeLessThan(baseline);
  expect(chargeFactor(turbo, { ...ecu, ignitionRetardDeg: [10,10,10] }, 4000, 0)).toBeLessThan(baseline);
  const state = { ...idleEngine(turbo), rpm: 4000, throttle: 1 };
  const input = { throttle: 1, loadNm: 80 };
  expect(stepEngine(turbo, state, { ...input, ecu: { ...ecu, torqueLimitNm: 50 } }, .01).torqueNm).toBeCloseTo(50);
  expect(stepEngine(turbo, state, { ...input, ecu: { ...ecu, revLimitRpm: 3900 } }, .01).torqueNm).toBeLessThan(0);
  expect(() => validateEcu(turbo, { ...ecu, boostTargetPa: Infinity })).toThrow();
});

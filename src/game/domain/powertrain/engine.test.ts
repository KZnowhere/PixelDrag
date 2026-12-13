import { describe, expect, it } from "vitest";
import { vehicleRegistry, validateEngine } from "../vehicles/catalog";
import { crankPowerW, idleEngine, stepEngine, torqueAtRpm, wattsPerHorsepower } from "./engine";

const engine = vehicleRegistry.getEngine("petrol-i4-na");
describe("crankshaft simulation", () => {
  it("interpolates net torque and derives power in watts", () => {
    expect(torqueAtRpm([[800, 70], [2800, 150]], 1300)).toBe(90);
    expect(crankPowerW(100, 6000)).toBeCloseTo(62831.853);
    expect(crankPowerW(100, 6000) / wattsPerHorsepower).toBeCloseTo(84.26, 1);
  });
  it("rejects non-monotonic torque curves and invalid inertia", () => {
    expect(() => validateEngine({ ...engine, torqueCurve: [[800, 30], [800, 80]] })).toThrow();
    expect(() => validateEngine({ ...engine, inertiaKgM2: 0 })).toThrow();
  });
  it("responds progressively to the throttle and external load", () => {
    const start = idleEngine(engine);
    let free = start, loaded = start;
    for (let i = 0; i < 60; i++) {
      free = stepEngine(engine, free, { throttle: 1, loadNm: 0 }, 1/60);
      loaded = stepEngine(engine, loaded, { throttle: 1, loadNm: 50 }, 1/60);
    }
    expect(free.throttle).toBeLessThan(1);
    expect(free.rpm).toBeGreaterThan(loaded.rpm);
    expect(loaded.rpm).toBeGreaterThan(engine.idleRpm);
    expect(free.temperatureC).toBeGreaterThan(20);
    expect(start).toEqual(idleEngine(engine));
  });
  it("cuts combustion at the limiter and applies optional heat damage", () => {
    const hot = { ...idleEngine(engine), temperatureC: 150, rpm: engine.limiterRpm, throttle: 1 };
    const step = stepEngine(engine, hot, { throttle: 1, loadNm: 0, damageEnabled: true }, 1/60);
    expect(step.torqueNm).toBeLessThan(0);
    expect(step.rpm).toBeLessThan(engine.limiterRpm);
    expect(step.condition).toBeLessThan(1);
    expect(stepEngine(engine, hot, { throttle: 1, loadNm: 0 }, 1/60).condition).toBe(1);
    expect(() => stepEngine(engine, hot, { throttle: NaN, loadNm: 0 }, 1/60)).toThrow();
  });
});

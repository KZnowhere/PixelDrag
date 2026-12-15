import { expect, it } from "vitest";
import { createCatalogAvailability } from "./availability";
import { vehicleRegistry as catalog } from "./catalog";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { acquire, parts, price, stock, toggle } from "../store";
import { emptyProgression, parseProgression } from "../progression";
import { conversionPreview, dyno, fitted } from "../workshop";
import { calibrate, parseTune } from "../tuning";
import { radiusM } from "../physics/tire";
import { crankPowerW, fullLoadTorque, idleEngine, stepEngine } from "../powertrain/engine";
import { manifoldTargetPa, stockEcu } from "../powertrain/induction";
import { ratioInGear } from "../powertrain/transmission";
import { parkedVehicle, stepVehicle, stockPhysics } from "../physics/vehicle";
import { dryStrip } from "../physics/resistance";
import { parkedPowertrain } from "../powertrain/assembly";
import { burnoutDriverInput, burnoutBrakeAxles } from "../burnout/drivePolicy";
import { splitAxleTorque } from "../powertrain/drivetrain";
import { eligibleOpponentVehicles } from "../ai/opponents";

const availability = createCatalogAvailability([kairoId]);
const garage = acquire(emptyProgression(), "truck", kairoId, availability);
const car = garage.vehicles[0];
const { engine, transmission, chassis, drive } = fitted(kairoId).powertrain;

it("delivers the rated plateau and shaft power at the specified speeds", () => {
  const ecu = stockEcu(engine);
  const torque = (rpm: number) => fullLoadTorque(engine, ecu, rpm, manifoldTargetPa(engine, rpm, 1, ecu.boostTargetPa));
  for (let rpm = 1600; rpm <= 2600; rpm += 50) expect(torque(rpm)).toBeCloseTo(450);
  expect(crankPowerW(torque(3600), 3600)).toBeCloseTo(140000);
  const result = dyno(engine);
  expect(result.torque).toBe(450);
  expect(result.curve.reduce((a, b) => a.hp > b.hp ? a : b).rpm).toBe(3600);
  const atPeak = { ...idleEngine(engine), rpm: 3600, throttle: 1, boostPa: engine.maxBoostPa };
  expect(stepEngine(engine, atPeak, { throttle: 1, loadNm: torque(3600) }, 1/60).powerW).toBeCloseTo(140000);
  expect(stepEngine(engine, { ...atPeak, rpm: engine.limiterRpm }, { throttle: 1, loadNm: 0 }, 1/60).torqueNm).toBeLessThan(0);
});

it("runs the dealer and AI configuration with the intended gearing, tires and brakes", () => {
  expect(price(chassis)).toBe(12500);
  expect(eligibleOpponentVehicles({ categories: ["diesel-truck"], drivetrains: ["RWD"] }, undefined, createCatalogAvailability([kairoId]))[0].configuration.vehicleId).toBe(kairoId);
  const setup = fitted(kairoId);
  expect(setup.frontTire).toEqual(setup.rearTire);
  expect(radiusM(setup.rearTire)).toBeCloseTo(.341);
  expect(setup.suspension.frontBrakeFraction).toBeCloseTo(.69);
  expect(ratioInGear(transmission, -1)).toBeCloseTo(-4.193 * 3.727);
  expect(transmission.forwardRatios).toEqual([4.508, 2.449, 1.474, 1, .726, .578]);
  const tuned = calibrate(setup, parseTune(car.configuration, { final: 3.728, gear0: 4.509 }));
  expect(ratioInGear(tuned.powertrain.transmission, 1)).toBeCloseTo(4.509 * 3.728);
});

it("routes real torque and burnout braking through the kit, rejecting unsupported drives", () => {
  const kit = conversionPreview(car, { layout: "AWD" });
  expect(kit.required).toContain("transferCase");
  expect(kit.after.massKg).toBeGreaterThan(kit.before.massKg);
  expect(kit.after.frontMassFraction).not.toBe(kit.before.frontMassFraction);
  expect(kit.after.drive.efficiency).toBeLessThan(drive.efficiency);
  expect(splitAxleTorque(drive, 900).frontNm).toBe(0);
  expect(splitAxleTorque(kit.after.drive, 900).frontNm).toBeGreaterThan(0);
  expect([drive, kit.after.drive].map(burnoutBrakeAxles)).toEqual(["front", "both"]);
  expect(() => conversionPreview(car, { layout: "FWD" })).toThrow(/layout/);
  expect(conversionPreview(car, { engineId: "diesel-i4-turbo" }).after.engine.id).toBe("diesel-i4-turbo");
  expect(catalog.getEngine("kd30-t").id).toBe(conversionPreview({
    id: "other", configuration: conversionPreview(car,{engineId:"diesel-i4-turbo"}).configuration,
  }, { engineId: "kd30-t" }).after.engine.id);
});

it("warms the driven rear tires in a brake-held burnout and changes slip with the AWD kit", () => {
  function prepare(layout: "RWD" | "AWD") {
    const setup = stockPhysics(conversionPreview(car, { layout }).after);
    let vehicle = parkedVehicle(dryStrip.ambientC), powertrain = parkedPowertrain(setup.powertrain, dryStrip.ambientC);
    for (let tick = 0; tick < 180; tick++) {
      const input = burnoutDriverInput(setup.powertrain.drive, {
        shifts: tick === 0 ? ["shiftUp"] : [], automatic: false,
        brake: 1, throttle: 1, clutch: tick < 60 ? 1 : 0,
      });
      ({ vehicle, powertrain } = stepVehicle(setup, vehicle, powertrain, input, dryStrip, 1 / 60));
    }
    return vehicle;
  }
  const rear = prepare("RWD"), both = prepare("AWD");
  expect(rear.rear.slip).toBeGreaterThan(.15);
  expect(rear.rear.temperatureC).toBeGreaterThan(rear.front.temperatureC);
  expect(both.rear.slip).not.toBeCloseTo(rear.rear.slip);
  expect(both.rear.temperatureC).toBeLessThan(rear.rear.temperatureC);
});

it("limits an oversized turbo by the fitted rail, validates the tune and handles removal", () => {
  let p = parseProgression(garage);
  const install = (id: string) => {
    const part = parts.find(t => t.id === id)!;
    p = parseProgression(toggle(stock(p, part, 1), p.vehicles[0], part, availability));
    return dyno(fitted(kairoId, p).powertrain.engine).hp;
  };
  const turbo = install("kd-compound");
  const rail = install("kd-rail");
  expect(install("kd-pump")).toBeGreaterThan(Math.max(turbo, rail));
  p = parseProgression({ ...p, vehicles: [{ ...p.vehicles[0], tune: { boost: 420, height: -25 } }] });
  expect(() => conversionPreview(p.vehicles[0], { engineId: "diesel-i4-turbo" })).toThrow(/Remove/);
  const removed = parseProgression(toggle(p, p.vehicles[0], parts.find(t => t.id === "kd-compound")!, availability));
  expect(removed.vehicles[0].tune).toEqual({ height: -25 });
  expect(() => parseProgression({ ...removed, vehicles: p.vehicles.map(v => ({ ...v, installed: [] })) })).toThrow(/tune/);
});

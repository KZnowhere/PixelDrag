import { expect, it } from "vitest";
import { vehicleRegistry } from "../vehicles/catalog";
import { advanceGearbox, neutralGear, ratioInGear, transmitTorque, type GearboxInput } from "./transmission";

const engine = vehicleRegistry.getEngine("petrol-i6-turbo");
const box = vehicleRegistry.getTransmission("manual-6-sport");
const first = { ...neutralGear, gear: 1 };
const shift: GearboxInput = { rpm: 6000, wheelOmega: 30, clutchPedal: 1, shiftRpm: 6500, shifts: ["shiftUp"], automatic: false };

it("decouples in neutral, during shifts and with the clutch pedal depressed", () => {
  const second = advanceGearbox(box, engine, first, shift, .02);
  expect(second.gear).toBe(2);
  expect(transmitTorque(box, neutralGear, 4000, 20, 0).outputNm).toBe(0);
  expect(transmitTorque(box, second, 4000, 20, 0).outputNm).toBe(0);
  expect(transmitTorque(box, first, 4000, 20, 1).outputNm).toBe(0);
  expect(advanceGearbox(box, engine, first, { ...shift, clutchPedal: 0 }, .02).missed).toBe(true);
});
it("limits clutch torque, interrupts shifts and protects against overrev", () => {
  const load = transmitTorque(box, first, 7000, 0, 0);
  expect(load.crankLoadNm).toBe(box.capacityNm);
  expect(load.outputNm).toBeCloseTo(box.capacityNm * ratioInGear(box, 1) * box.efficiency);
  const high = { ...neutralGear, gear: 3 };
  expect(advanceGearbox(box, engine, high, { ...shift, wheelOmega: 200, shifts: ["shiftDown"] }, .02)).toMatchObject({ gear: 3, missed: true });
  expect(ratioInGear(box, -1)).toBeLessThan(0);
});
it("automatically selects drive, shifts up and multiplies converter torque at stall", () => {
  const auto = vehicleRegistry.getTransmission("drag-auto-3");
  expect(advanceGearbox(auto, engine, neutralGear, { ...shift, automatic: true }, .02).gear).toBe(1);
  expect(advanceGearbox(auto, engine, first, { ...shift, rpm: 7100, wheelOmega: 95, automatic: true }, .02).gear).toBe(2);
  const stall = transmitTorque(auto, first, 3500, 0, 0);
  expect(stall.outputNm).toBeCloseTo(stall.crankLoadNm * ratioInGear(auto, 1) * auto.efficiency * auto.stallMultiplier);
});

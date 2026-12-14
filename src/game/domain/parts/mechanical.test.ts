import { describe, expect, it } from "vitest";
import { mechanicalKey, performancePartIds } from "./mechanical";
import { vehicleRegistry } from "../vehicles/catalog";
import { emptyProgression, parseProgression, type OwnedVehicle } from "../progression";
import { appearance, parts } from "../store";
import { fitted, dyno } from "../workshop";
import { calibrate, ranges } from "../tuning";
import { rating } from "../performance";
import { parkedVehicle, stepVehicle } from "../physics/vehicle";
import { parkedPowertrain } from "../powertrain/assembly";
import { resolveTrack } from "../racing/tracks";
import { raceDistances } from "../racing/distances";
import { createGameRuntime } from "../../application/runtime";
import { createCatalogAvailability } from "../vehicles/availability";
import { createPlayerProfile } from "../player";

const id = "kairo-d300-ec-2026";
const config = vehicleRegistry.stockConfiguration(id);
const base: OwnedVehicle = { id: "cp03-car", configuration: config };
function garage(car: OwnedVehicle) {
  return parseProgression({ ...emptyProgression(), vehicles: [car], activeVehicleId: car.id,
    parts: (car.installed ?? []).map(id => ({ id: "owned-" + id, partId: id, quantity: 1 })) });
}
const tip: OwnedVehicle = { ...base, installed: ["titanium"], style: { paint: 3, kit: 2, hood: 1, bar: 1, chute: 1 } };
const modified: OwnedVehicle = { ...base, installed: ["gold", "radial", "front-sport", "kd-vgt", "kd-fuel", "rally"],
  tune: { front: 200, rear: 190, height: -20 } };
const modifiedLook: OwnedVehicle = { ...modified, installed: [...modified.installed!, "titanium"], style: tip.style };

function setup(car: OwnedVehicle) { return calibrate(fitted(id, garage(car)), car.tune); }
function simulate(car: OwnedVehicle) {
  const build = setup(car), road = resolveTrack("professional").road;
  let v = parkedVehicle(road.ambientC), p = parkedPowertrain(build.powertrain, road.ambientC);
  const beams = [raceDistances.quarter, raceDistances.half, raceDistances.mile];
  const splits: number[] = [];
  for (let tick = 0; tick < 60 * 110 && splits.length < beams.length; tick++) {
    const prev = v.distanceM;
    ({ vehicle: v, powertrain: p } = stepVehicle(build, v, p, {
      automatic: true, throttle: 1, brake: 0, clutch: 0, shifts: [],
      engineControls: { ecu: build.ecu },
    }, road, 1 / 60));
    while (splits.length < beams.length && v.distanceM >= beams[splits.length])
      splits.push((tick + (beams[splits.length] - prev) / (v.distanceM - prev)) / 60);
  }
  expect(splits).toHaveLength(3);
  return { splits, v, p };
}
describe("CP03 mechanical-only isolation", () => {
  it("keeps every functional and mechanical ID, rejects unknown IDs and excludes only cosmetics", () => {
    expect(performancePartIds(parts.map(p => p.id))).toEqual(parts.filter(p => p.id !== "titanium").map(p => p.id));
    expect(() => performancePartIds(["unknown"])).toThrow("Unknown part");
  });
  it("uses a canonical key independent of cosmetic IDs and input ordering", () => {
    expect(mechanicalKey(config, ["gold", "titanium", "radial"], { rear: 190, front: 200 }))
      .toBe(mechanicalKey(config, ["radial", "gold"], { front: 200, rear: 190 }));
    expect(mechanicalKey(config, ["lock"])).not.toBe(mechanicalKey(config));
    expect(mechanicalKey(config, ["gold"])).not.toBe(mechanicalKey(config));
    expect(mechanicalKey(config, [], { rear: 190 })).not.toBe(mechanicalKey(config));
  });
  it("changes appearance but leaves fitted stock and upgraded physics, dyno and ranges exactly equal", () => {
    for (const [a,b] of [[base, tip], [modified, modifiedLook]] as const) {
      expect(appearance(a)).not.toEqual(appearance(b));
      const before = setup(a), after = setup(b);
      expect(after).toEqual(before);
      expect(dyno(after.powertrain.engine, after.ecu)).toEqual(dyno(before.powertrain.engine, before.ecu));
      expect(ranges(config, false, b.installed)).toEqual(ranges(config, false, a.installed));
    }
    expect(setup(modified).powertrain.drive.inertiaKgM2).toBeCloseTo(setup(base).powertrain.drive.inertiaKgM2 * .95);
    expect(setup(modified).powertrain.engine.maxBoostPa).toBe(205000);
    expect(setup(modified).rearTire.compound).toBe("radial");
    expect(setup(modified).frontTire.compound).toBe("sport");
    expect(setup(modified).suspension.springRateNm).toBe(70000);
  });
  it("reuses the exact rating object for cosmetic edits and validates invalid tuning on cache hits", () => {
    const before = rating(id, garage(base));
    expect(rating(id, garage(tip))).toBe(before);
    const upgraded = rating(id, garage(modified));
    expect(rating(id, garage(modifiedLook))).toBe(upgraded);
    expect(upgraded).not.toBe(before);
    expect(() => rating(id, { ...garage(base), vehicles: [{ ...base, tune: { cap: NaN } }] })).toThrow();
  }, 30000);
  it("produces identical simulation state and times at all three physical beams", () => {
    expect(simulate(tip)).toEqual(simulate(base));
    expect(simulate(modifiedLook)).toEqual(simulate(modified));
  }, 30000);
  it("reuses the runtime setup across appearance changes but rebuilds for actual hardware and tune changes", () => {
    const runtime = createGameRuntime(console.error, "retain", createCatalogAvailability([id]));
    runtime.restoreProgress({ ...runtime.getProgress(), player: {
      ...createPlayerProfile("123e4567-e89b-42d3-a456-426614174000", "CP03 Driver"), progression: garage(base),
    } });
    const before = runtime.getSetup();
    runtime.updateGarage(garage(tip));
    expect(runtime.getSetup()).toBe(before);
    expect(runtime.getSnapshot().player?.progression?.vehicles[0].style).toEqual(tip.style);
    runtime.updateGarage(garage(modified));
    const upgraded = runtime.getSetup();
    expect(upgraded).not.toBe(before);
    runtime.updateGarage(garage(modifiedLook));
    expect(runtime.getSetup()).toBe(upgraded);
    runtime.updateGarage(garage({ ...modifiedLook, tune: { ...modifiedLook.tune, rear: 195 } }));
    expect(runtime.getSetup()).not.toBe(upgraded);
  });
});

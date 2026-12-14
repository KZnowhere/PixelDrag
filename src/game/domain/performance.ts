import { calibrate, parseTune } from "./tuning";
import { dyno, fitted } from "./workshop";
import { stepVehicle, parkedVehicle } from "./physics/vehicle";
import { parkedPowertrain } from "./powertrain/assembly";
import { compounds } from "./physics/tire";
import { raceDistances } from "./racing/distances";
import { resolveTrack } from "./racing/tracks";
import type { PlayerProgression } from "./progression";
import { active } from "./workshop";
import { mechanicalKey, performancePartIds } from "./parts/mechanical";
import { vehicleRegistry } from "./vehicles/catalog";

export const ranks = ["D", "C", "B", "A", "S", "R", "X"] as const;
export const classNames = [
  "Stock",
  "Street",
  "Street Modified",
  "Performance",
  "Race Spec",
  "Professional Drag",
  "Unlimited Drag",
];
const cache = new Map<string, ReturnType<typeof benchmark>>();
// A bounded second-level cache avoids rebuilding the fitted setup just to rediscover
// the same benchmark when only appearance, ownership or wallet data changes.
const ratings = new Map<string, ReturnType<typeof calculateRating>>();
function benchmark(setup: ReturnType<typeof calibrate>) {
  const { engine, drive, transmission, massKg } = setup.powertrain;
  const road = resolveTrack("professional").road;
  let v = parkedVehicle(road.ambientC),
    p = parkedPowertrain(setup.powertrain, road.ambientC);
  const time = { quarter: 0, half: 0, mile: 0 };
  const keys = ["quarter", "half", "mile"] as const;
  let k = 0;
  for (let i = 0; i < 60 * 110 && k < 3; i++) {
    const start = v.distanceM;
    const next = stepVehicle(
      setup,
      v,
      p,
      { automatic: true, brake: 0, clutch: 0, throttle: 1, shifts: [], engineControls: { ecu: setup.ecu } },
      road,
      1 / 60,
    );
    v = next.vehicle;
    p = next.powertrain;
    const beam = raceDistances[keys[k]];
    if (v.distanceM >= beam) {
      time[keys[k]] = (i + (beam - start) / (v.distanceM - start)) / 60;
      k++;
    }
  }
  const wheel = dyno(engine, setup.ecu).hp * drive.efficiency * transmission.efficiency;
  const grip =
    compounds[setup.frontTire.compound].mu * drive.frontFraction +
    compounds[setup.rearTire.compound].mu * (1 - drive.frontFraction);
  const points = Math.round(
    4900 / (time.quarter || 110) + 5100 / (time.mile || 110) + (0.48 * wheel * 1000) / massKg + 70 * grip,
  );
  if (!Number.isFinite(points)) throw Error("Invalid benchmark");
  return Object.freeze({ points, time: Object.freeze(time), wheel: Math.round(wheel) });
}
function calculateRating(id: string, garage: PlayerProgression | undefined, tune: ReturnType<typeof parseTune>) {
  const setup = fitted(id, garage);
  function measure(map: typeof tune) {
    const build = calibrate(setup, map);
    const key = JSON.stringify(build);
    let result = cache.get(key);
    if (!result) {
      result = benchmark(build);
      if (cache.size >= 96) cache.delete(cache.keys().next().value!);
      cache.set(key, result);
    }
    return result;
  }
  const current = measure(tune);
  // Detuning cannot make a car eligible for a lower class.
  const points = Math.max(current.points, measure({}).points);
  const rank = [495, 535, 610, 680, 765, 875].filter((n) => points >= n).length;
  return Object.freeze({ ...current, points, rank, grade: ranks[rank] });
}
export function rating(id: string, garage?: PlayerProgression) {
  const car = active(garage, id);
  const config = car?.configuration ?? vehicleRegistry.stockConfiguration(id);
  const ids = performancePartIds(car?.installed);
  // Validate even on a cache hit; invalid persisted tuning must never be masked.
  const tune = car?.tune ? parseTune(config, car.tune, ids.includes("n2o"), ids) : {};
  const key = mechanicalKey(config, ids, tune);
  let result = ratings.get(key);
  if (!result) {
    result = calculateRating(id, garage, tune);
    if (ratings.size >= 96) ratings.delete(ratings.keys().next().value!);
    ratings.set(key, result);
  }
  return result;
}

import { calibrate, parseTune } from "./tuning";
import { dyno, fitted } from "./workshop";
import { stepVehicle, parkedVehicle } from "./physics/vehicle";
import { parkedPowertrain } from "./powertrain/assembly";
import { compounds } from "./physics/tire";
import { raceDistances } from "./racing/distances";
import { resolveTrack } from "./racing/tracks";
import type { PlayerProgression } from "./progression";
import { active } from "./workshop";
import { parts } from "./store";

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
export function rating(id: string, garage?: PlayerProgression) {
  const car = active(garage, id);
  if (car?.installed?.some((item) => !parts.some((p) => p.id === item))) throw Error("Unrecognized part");
  const setup = fitted(id, garage),
    tune = car?.tune ? parseTune(car.configuration, car.tune, car.installed?.includes("n2o"), car.installed) : {};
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
  return { ...current, points, rank, grade: ranks[rank] };
}

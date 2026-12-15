import { expect, it } from "vitest";
import { createCatalogAvailability } from "./availability";
import { acquire } from "../store";
import { emptyProgression } from "../progression";
import { historicalLoadouts, materializeHistoricalLoadout } from "./historicalLoadouts.testSupport";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { conversionPreview, fitted, replace } from "../workshop";
import { calibrate } from "../tuning";
import { parkedVehicle, stepVehicle } from "../physics/vehicle";
import { parkedPowertrain } from "../powertrain/assembly";
import { idleBurnout, transitionBurnout } from "../burnout/session";
import { resolveTrack } from "../racing/tracks";
import { advanceRaceDistance, idleRace, synchronizeRace } from "../racing/session";
import { advanceTelemetry, beginTelemetry } from "../racing/telemetry";

// Use the game timing beams, 66 ft trap zones and driven-axle slip collector.
// Like the class benchmark, start at rest in neutral with no rollout or reaction time.
const p = acquire(emptyProgression(), "truck", kairoId, createCatalogAvailability([kairoId]));
function measure(build: ReturnType<typeof materializeHistoricalLoadout>, awd = false) {
  const { car } = build;
  const configuration = awd ? conversionPreview(car, { layout: "AWD" }).configuration : car.configuration;
  const setup = calibrate(fitted(kairoId, replace(build.next, { ...car, configuration })), car.tune);
  const road = resolveTrack("professional").road;
  let vehicle = parkedVehicle(road.ambientC), powertrain = parkedPowertrain(setup.powertrain, road.ambientC);
  const input = { throttle: 1, brake: 0, clutch: 0, shifts: [], automatic: true, engineControls: { ecu: setup.ecu } };
  const start = {
    vehicle, powertrain, configuration, road, treeMode: "pro" as const,
    burnout: transitionBurnout(transitionBurnout(idleBurnout, "prepare"), "skip"),
    greenElapsedMs: 0, reactionMs: 0, departureElapsedMs: 0, snapshotTick: 0,
    snapshotElapsedMs: 0, startBeamM: 0, distanceAfterBeamM: 0,
  };
  const waiting = synchronizeRace(idleRace, { phase: "awaitingLaunch" }, "mile", "professional");
  let race = synchronizeRace(waiting, { phase: "active", start });
  let report = beginTelemetry(start, input, setup.powertrain.drive.frontFraction);
  for (let tick = 1; tick <= 60*110 && race.phase === "racing"; tick++) {
    const before = vehicle, ms = tick * 1000 / 60;
    ({ vehicle, powertrain } = stepVehicle(setup, vehicle, powertrain, input, road, 1/60));
    race = advanceRaceDistance(race, before, vehicle, (tick-1)*1000/60, ms, tick);
    const finish = race.phase === "finished" ? race.finish : undefined;
    report = advanceTelemetry(report, tick, ms, vehicle, powertrain, input, finish?.etMs ?? ms, !!finish);
  }
  if (race.phase !== "finished" || !report.hundredMs) throw Error(JSON.stringify({hp: build.dynoRun.hp, last:report.last, shifts:report.shifts.slice(-6)}));
  const { splits } = race.finish;
  const split = (id: string) => splits.find(s => s.id === id)!;
  const beams = ["quarter", "half", "mile"].map(id => {
    const s = split(id);
    return [s.etMs / 1000, s.trapSpeedMps! * 3.6];
  });
  return {
    hundred: report.hundredMs / 1000, sixty: split("60ft").etMs / 1000, beams,
    peak: report.peakSpeedMps * 3.6, spin: report.wheelspinMs / 1000,
    shifts: report.shifts.filter(s => s.from > 0).map(s => [s.to, s.etMs/1000]),
    frontC: vehicle.front.temperatureC, rearC: vehicle.rear.temperatureC,
  };
}

it("finishes all timed beams for each historical loadout and measures the AWD launch", () => {
  const builds = historicalLoadouts.map(r => materializeHistoricalLoadout(p, "truck", r));
  const results = [...builds.map(b => measure(b)), measure(builds[0], true)];
  for (const row of results) {
    expect(row.sixty).toBeLessThan(row.hundred);
    expect(row.shifts.length).toBeGreaterThan(1);
    expect(row.shifts.map(([gear]) => gear)).toEqual(row.shifts.map((_, i) => i + 2));
    let time = row.sixty;
    for (const [elapsed, trap] of row.beams) {
      expect(elapsed).toBeGreaterThan(time);
      expect(trap).toBeGreaterThan(0);
      time = elapsed;
    }
  }
  expect(results[0]).toEqual(measure(builds[0]));
  expect(results[4].spin).toBeLessThan(results[0].spin);
  expect(results[3].beams[0][0]).toBeLessThan(results[0].beams[0][0]);
  console.log("D300", JSON.stringify(results, (_, n) => typeof n === "number" ? +n.toFixed(3) : n));
}, 30000);

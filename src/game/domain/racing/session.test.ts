import { describe, expect, it } from "vitest";
import { idleRace, synchronizeRace } from "./session";
import { beginRaceHandoff, idleRaceHandoff, interruptRaceHandoff, resolveRaceHandoff } from "../burnout/raceHandoff";
import { startTree, stepTree } from "../burnout/tree";
import { idleBurnout, transitionBurnout } from "../burnout/session";
import { idleStaging } from "../burnout/staging";
import { vehicleRegistry } from "../vehicles/catalog";
import { parkedVehicle } from "../physics/vehicle";
import { parkedPowertrain } from "../powertrain/assembly";
import { dryStrip } from "../physics/resistance";

const waiting = beginRaceHandoff(idleRaceHandoff);
const ready = synchronizeRace(idleRace, waiting);
const configuration = vehicleRegistry.stockConfiguration("kairo-d300-ec-2026");
const snapshot = {
  configuration, road: dryStrip,
  burnout: transitionBurnout(transitionBurnout(idleBurnout, "prepare"), "skip"),
  staging: { ...idleStaging, phase: "ready" as const, originM: 5 },
  tick: 500, vehicle: { ...parkedVehicle(20), distanceM: 6 },
  powertrain: parkedPowertrain(vehicleRegistry.resolveConfiguration(configuration)),
};
function launch(ticks: number) {
  let tree = startTree("pro");
  for (let i = 0; i < ticks; i++) tree = stepTree(tree, .7, .7, true);
  return resolveRaceHandoff(waiting, stepTree(tree, .9, 1, true), snapshot);
}

describe("R01 race lifecycle", () => {
  it("starts only from authoritative awaitingLaunch and consumes a valid handoff once", () => {
    expect(ready.phase).toBe("awaitingLaunch");
    expect(synchronizeRace(ready, waiting)).toBe(ready);
    const active = launch(60);
    if (active.phase !== "active") throw Error("Missing valid handoff");
    expect(synchronizeRace(idleRace, active)).toBe(idleRace);
    const race = synchronizeRace(ready, active);
    expect(race.phase).toBe("racing");
    if (race.phase !== "racing") throw Error("Missing race");
    expect(race.start).toBe(active.start);
    expect(race.start.vehicle).toBe(snapshot.vehicle);
    expect(race.start.powertrain).toBe(snapshot.powertrain);
    expect(synchronizeRace(race, active)).toBe(race);
    expect(Object.isFrozen(race)).toBe(true);
  });
  it("never treats a false start as a running race", () => {
    const red = launch(20);
    const invalid = synchronizeRace(ready, red);
    expect(invalid).toMatchObject({ phase: "invalid", reason: "falseStart" });
    if (invalid.phase !== "invalid") throw Error("Missing invalid result");
    expect(invalid.reactionMs).toBeLessThan(0);
    expect(synchronizeRace(invalid, launch(60))).toBe(invalid);
  });
  it.each(["pause", "visibility", "frameDelay", "cancelled"] as const)("invalidates prelaunch on %s", reason => {
    const invalid = synchronizeRace(ready, interruptRaceHandoff(waiting, reason));
    expect(invalid).toEqual({ phase: "invalid", trackId: "professional", distanceId: "quarter", reason, reactionMs: null });
  });
  it("aborts a launched run while retaining its exact immutable start", () => {
    const active = launch(60);
    const race = synchronizeRace(ready, active);
    const stopped = interruptRaceHandoff(active, "previewStopped");
    const aborted = synchronizeRace(race, stopped);
    expect(aborted).toMatchObject({ phase: "aborted", reason: "previewStopped" });
    if (race.phase !== "racing" || aborted.phase !== "aborted") throw Error("Missing transition");
    expect(aborted.start).toBe(race.start);
    expect(synchronizeRace(aborted, active)).toBe(aborted);
  });
  it("ignores unrelated or out-of-order handoff states", () => {
    expect(synchronizeRace(idleRace, idleRaceHandoff)).toBe(idleRace);
    expect(synchronizeRace(idleRace, interruptRaceHandoff(waiting, "pause"))).toBe(idleRace);
    expect(synchronizeRace(ready, idleRaceHandoff)).toBe(ready);
  });
});

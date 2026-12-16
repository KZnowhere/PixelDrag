import { bodyCatalog, bodyParts } from "../body/catalog";
import { equipBody } from "../store";
import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { createAiLaunchSession } from "../../application/ai/launchSession";
import { createAiParticipant, type AiParticipantState } from "../../application/ai/participant";
import { STEP_MS } from "../../application/clock";
import { difficultyPlan } from "../ai/difficulty";
import { createShiftStrategy } from "../ai/shifting";
import { settleFinish } from "../economy/settlement";
import { rating } from "../performance";
import { createPlayerProfile } from "../player";
import { emptyProgression, parseProgression, type PlayerProgression } from "../progression";
import type { RaceDistanceId } from "../racing/distances";
import { advanceRaceDistance, idleRace, synchronizeRace } from "../racing/session";
import { acquire, appearance, equipRims, stock } from "../store";
import { calibrate } from "../tuning";
import { createCatalogAvailability } from "../vehicles/availability";
import { fitted } from "../workshop";
import { rimSelection, wheelCatalog } from "./wheels";

const model = "kairo-d300-ec-2026", catalog = createCatalogAvailability([model]);
const inventory = acquire(emptyProgression(), "truck", model, catalog);
const installed = ["gold", "radial", "front-sport", "kd-vgt", "kd-fuel", "rally", "titanium"];
const garage = wheelCatalog.reduce<PlayerProgression>((p, wheel) => stock(p, wheel, 1), parseProgression({
  ...inventory, vehicles: [{ ...inventory.vehicles[0], installed, tune: { front:200, rear:190, height:-20 } }],
  parts: installed.map(partId => ({ id:"owned-"+partId, partId, quantity:1 })),
}));

// Drive the production fixed-tick host with the same deterministic pedal and shift policy.
// Include launch inputs and physics in the digest so equal rounded times alone cannot pass.
function run(p: PlayerProgression, distance: RaceDistanceId) {
  const track = "professional", seed = 30008, level = 4;
  const car = p.vehicles[0], config = car.configuration;
  const setup = calibrate(fitted(model, p), car.tune);
  const plan = difficultyPlan(level, seed, setup.powertrain.engine.redlineRpm);
  const launch = createAiLaunchSession(config, track, distance, seed, "pro", {...plan.launch, burnout:"skip"}, setup);
  const digest = createHash("sha256");
  function record(state: AiParticipantState) {
    digest.update(JSON.stringify([state.lastInput, state.vehicle, state.powertrain]));
  }
  let prep = launch.initial;
  for (let i=0; i<2700 && prep.phase!=="launched" && prep.phase!=="invalid"; i++) {
    prep = launch.step(prep);
    record(prep.participant);
  }
  if (prep.handoff.phase !== "active") throw Error("Launch failed: "+prep.reason);
  let race = synchronizeRace(synchronizeRace(idleRace, {phase:"awaitingLaunch"}, distance, track), prep.handoff);
  const driver = createAiParticipant(config, track, distance, seed, setup);
  const shifts = createShiftStrategy(config, plan.shift);
  let state = prep.participant;
  for (let i=0; i<10801 && race.phase==="racing"; i++) {
    const before = state;
    state = driver.step(before, shifts.policy, {phase:"racing", treePhase:"launched"});
    record(state);
    race = advanceRaceDistance(race, before.vehicle, state.vehicle,
      before.driver.tick*STEP_MS, state.driver.tick*STEP_MS, state.driver.tick);
  }
  if (race.phase !== "finished") throw Error("Did not finish "+distance);
  if (race.finish.trapSpeedMps === null) throw Error("Missing trap speed");
  const player = createPlayerProfile("123e4567-e89b-42d3-a456-426614174000","Test driver");
  const pass = { id:"wheel-run", completedAt:"2026-01-01T00:00:00.000Z", vehicleId:model, trackId:track,
    distanceId:distance, rtMs:prep.handoff.start.reactionMs, etMs:race.finish.etMs, trapMps:race.finish.trapSpeedMps } as const;
  const rewards = (["player","opponent"] as const).map(result=>{
    const updated = settleFinish({...player,progression:p}, pass, result, { difficulty:level }, catalog);
    return { credits:updated.credits, xp:updated.xp, stats:updated.stats, ledger:updated.ledger, history:updated.progression!.raceHistory };
  });
  expect(rewards[0].credits).toBeGreaterThan(player.credits);
  expect(rewards[1].credits).toBe(player.credits);
  return { setup, rating:rating(model,p), trajectory:digest.digest("hex"), race, rewards };
}

const factoryWheels = parseProgression({
  ...garage, vehicles:[{ ...garage.vehicles[0], installed:installed.filter(id=>id!=="gold") }],
});

it.each(["quarter","half","mile"] as const)("keeps all six rim changes out of %s timing, performance and payouts",distance=>{
  for (const control of [factoryWheels,garage]) {
    const vehicle = control.vehicles[0];
    expect(appearance(vehicle).rims).toBeUndefined();
    const original = run(control,distance);
    for (const wheel of wheelCatalog) {
      const selection = rimSelection(wheel.id, undefined, "plus");
      const equipped = parseProgression(equipRims(control,vehicle,"both",selection,catalog));
      expect(appearance(equipped.vehicles[0]).rims).toEqual({front:selection,rear:selection});
      expect(run(equipped,distance),wheel.id).toEqual(original);
    }
  }
}, 30000);

it("KB07 holds physics, AI, class, finish and settlement constant for every body selection",()=>{
  const paid=bodyParts.reduce<PlayerProgression>((p,v)=>stock(p,v,1),garage);
  const control=equipRims(paid,paid.vehicles[0],"rear",rimSelection("wheel_05","bronze"),catalog);
  const reference=run(control,"quarter");
  for(const v of bodyCatalog) {
    const edited=equipBody(control,control.vehicles[0],v.id,catalog);
    const saved=parseProgression(JSON.parse(JSON.stringify(edited)));
    expect(saved.vehicles[0].body?.[v.slot]).toBe(v.code);
    expect(run(saved,"quarter"),v.id).toEqual(reference);
  }
},120000);

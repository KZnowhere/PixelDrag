import { expect, it } from "vitest";
import { kairoId } from "../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { createCatalogAvailability, productionCatalog } from "../domain/vehicles/availability";
import { acquire } from "../domain/store";
import { emptyProgression, parseProgression } from "../domain/progression";
import { challenge, rivals, rivalVehicle, validateInvitation } from "../domain/career";
import { difficulties, difficultyConstraints } from "../domain/ai/difficulty";
import { eligibleOpponentVehicles, generateOpponent } from "../domain/ai/opponents";
import { vehicleRegistry } from "../domain/vehicles/catalog";
import { retiredPrototypeIds } from "../domain/vehicles/retiredIds";
import { goals, redeemBlueprint, completeGoals } from "../domain/goals";
import { cupById } from "../domain/cup";
import { createDifficultyOpponent } from "./ai/difficultyOpponent";
import { runCalibrationTrial } from "./ai/calibration";
import { enterCup } from "./bracket";

const catalog = createCatalogAvailability([kairoId]);
const garage = acquire(emptyProgression(), "driver-truck", kairoId, catalog);

it("builds the diesel career ladder and every opponent skill without prototype cars", () => {
  const invite = challenge(garage, rivals[0], catalog);
  expect(invite.fixedVehicle).toEqual(kairoId);
  validateInvitation(garage, invite, rivals[0].distance, catalog);
  for (const r of rivals) expect(rivalVehicle(r, catalog)).toBe(kairoId);
  for (const { level, conversionBudget } of difficulties) {
    const ai = createDifficultyOpponent({ raceId: "diesel-mirror", slot: 0, seed: 2026 },
      level, "professional", "quarter", "pro", undefined, undefined, catalog);
    expect(ai.definition.configuration.vehicleId).toBe(kairoId);
    expect(ai.build!.spent + ai.definition.conversionCost).toBeLessThanOrEqual(conversionBudget);
    expect(ai.build!.installed).not.toContain("n2o");
  }
});

it("runs the seeded heats for a single-model Diesel Cup and persists the field", () => {
  const p = parseProgression(enterCup(garage, cupById("diesel"), "diesel-cup", 33, catalog));
  expect(p.bracket!.field.map(o => o.vehicle)).toEqual(Array(7).fill(kairoId));
  expect(parseProgression(JSON.parse(JSON.stringify(p))).bracket).toEqual(p.bracket);
}, 30000);

it.each(["quarter", "half", "mile"] as const)("stages and finishes a stock D300 AI %s", distanceId => {
  const run = runCalibrationTrial({ vehicleId: kairoId, trackId: "professional", distanceId }, 4, 2026);
  expect(run.phase).toBe("finished");
  expect(run.etMs).toBeGreaterThan(0);
  expect(run.trapMps).toBeGreaterThan(0);
}, 15000);

// PVR04: active availability derives from lifecycle; retained fixture definitions cannot enter production.
it("filters every historical model out of production competition pools", () => {
  const configs = retiredPrototypeIds.map(vehicleId=>({...vehicleRegistry.stockConfiguration(kairoId),vehicleId}));
  expect(eligibleOpponentVehicles({}, configs, productionCatalog)).toEqual([]);
  for (const d of difficulties)
    expect(difficultyConstraints(d.level, {}, productionCatalog).vehicleIds).toEqual(productionCatalog.listVehicles().map(v=>v.id));
  expect(() => generateOpponent({raceId:"retired",slot:0,seed:5,configurations:configs},productionCatalog)).toThrow(/No eligible/);
});
it("uses validated fixed-rival configurations but keeps ordinary fixed entries stock", () => {
  const request = {raceId:"fixed-rival",slot:0,seed:31};
  const ai = createDifficultyOpponent(request,7,"professional","quarter","pro",undefined,kairoId,catalog,true);
  expect(ai.definition.configuration.vehicleId).toBe(kairoId);
  expect(ai.build!.spent + ai.definition.conversionCost).toBeLessThanOrEqual(20000);
  const fixed = createDifficultyOpponent(request,7,"professional","quarter","pro",undefined,kairoId,catalog);
  expect(fixed.definition.configuration).toMatchObject(vehicleRegistry.stockConfiguration(kairoId));
  expect(fixed.build).toBeNull();
});
it("retains an old blueprint without allowing a new grant or redemption", () => {
  const date = new Date("2026-12-14T12:00:00.000Z");
  const finish = {id:"win",completedAt:date.toISOString(),won:true,vehicleId:kairoId,trackId:"professional" as const,distanceId:"quarter" as const,rtMs:100,etMs:17000,trapMps:35};
  const p = {...garage,raceHistory:[finish]};
  expect(completeGoals(p,finish,3,catalog).progression.unlocks).not.toContain("blueprint-arc");
  const old = {...p,unlocks:["blueprint-arc"]};
  expect(goals(old,date,catalog)).toMatchObject({blueprint:true,blueprintAvailable:false});
  expect(completeGoals(old,finish,4,catalog).progression.unlocks).toEqual(old.unlocks);
  expect(()=>redeemBlueprint(old,catalog)).toThrow(/retained/);
});

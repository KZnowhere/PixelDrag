import { expect, it } from "vitest";
import { kairoId } from "../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { createCatalogAvailability } from "../domain/vehicles/availability";
import { acquire } from "../domain/store";
import { emptyProgression, parseProgression } from "../domain/progression";
import { challenge, rivals, rivalVehicle, validateInvitation } from "../domain/career";
import { difficulties } from "../domain/ai/difficulty";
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

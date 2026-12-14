import { it, expect } from "vitest";
import { createPlayerProfile } from "./player";
import { recordFinish } from "./record";
it("stores a valid time slip once and leaves the wallet unchanged", () => {
  const player = createPlayerProfile("123e4567-e89b-42d3-a456-426614174000", "Racer");
  const race = {
    id: "unique",
    trackId: "airport",
    distanceId: "quarter",
    rtMs: 105,
    etMs: 11000,
    trapMps: 50,
    completedAt: new Date(0).toISOString(),
    vehicleId: "prototype-rwd",
  } as const;
  const result = recordFinish(player, race, "player");
  expect(recordFinish(result, race, "player")).toBe(result);
  expect(result.stats).toMatchObject({ wins: 1, bestQuarterMileMs: 11000 });
  expect(result.credits).toBe(player.credits);
});

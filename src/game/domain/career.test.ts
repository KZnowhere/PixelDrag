import { it, expect } from "vitest";
import { rivals, challenge, available, beaten, defeatRival, validateInvitation, rivalBest, rivalVehicle } from "./career";
import { productionCatalog } from "./vehicles/availability";
import { acquire } from "./store";
import { kairoId } from "../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { createMatchHost } from "../application/ai/match";
import { emptyProgression, parseProgression } from "./progression";

it("unlocks seven independent rival identities using released vehicles and permits rematches", () => {
  let p: ReturnType<typeof emptyProgression> = acquire(emptyProgression(), "career-truck", kairoId, productionCatalog);
  expect(new Set(rivals.map(r => r.id)).size).toBe(7);
  expect(rivals.every(r => rivalVehicle(r, productionCatalog) === kairoId)).toBe(true);
  for (const r of rivals) {
    const next = rivals.at(r.difficulty);
    if (next) expect(() => challenge(p, next, productionCatalog)).toThrow();
    expect(available(p, r, productionCatalog)).toBe(true);
    const invite = challenge(p, r, productionCatalog);
    const m = createMatchHost(invite, "professional", r.distance, productionCatalog).initial;
    expect(m.definition.configuration.vehicleId).toBe(kairoId);
    validateInvitation(p, invite, r.distance, productionCatalog);
    expect(() => validateInvitation(p, { ...invite, seed: 42 }, r.distance, productionCatalog)).toThrow();
    p = parseProgression(JSON.parse(JSON.stringify(defeatRival(p, r, productionCatalog))));
    expect(beaten(p, r)).toBe(true);
    expect(defeatRival(p, r, productionCatalog)).toBe(p);
    expect(challenge(p, r, productionCatalog)).toEqual(invite);
  }
});
it("keeps the fastest rival finish apart from unrelated passes", () => {
  const raceHistory = [10021, 12510, 8110].map((etMs, i) => ({
    etMs,
    id: "r" + i,
    vehicleId: "arc-sport",
    rtMs: 50,
    trapMps: 45,
    trackId: "professional",
    distanceId: "quarter",
    rival: rivals[i === 2 ? 1 : 0].id,
    completedAt: new Date(0).toISOString(),
  }));
  expect(rivalBest(parseProgression({ ...emptyProgression(), raceHistory }), rivals[0])).toBe("10.021 s");
});

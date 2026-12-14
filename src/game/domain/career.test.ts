import { it, expect } from "vitest";
import { rivals, challenge, available, beaten, defeatRival, validateInvitation, rivalBest } from "./career";
import { createMatchHost } from "../application/ai/match";
import { emptyProgression, parseProgression } from "./progression";

it("unlocks seven distinct stock invitations in order and permits rematches", () => {
  let p = emptyProgression();
  expect(new Set(rivals.map((r) => r.vehicle)).size).toBe(7);
  for (const r of rivals) {
    const next = rivals.at(r.difficulty);
    if (next) expect(() => challenge(p, next)).toThrow();
    expect(available(p, r)).toBe(true);
    const invite = challenge(p, r);
    const m = createMatchHost(invite, "professional", r.distance).initial;
    expect(m.definition.configuration.vehicleId).toBe(r.vehicle);
    validateInvitation(p, invite, r.distance);
    expect(() => validateInvitation(p, { ...invite, seed: 42 }, r.distance)).toThrow();
    p = parseProgression(JSON.parse(JSON.stringify(defeatRival(p, r))));
    expect(beaten(p, r)).toBe(true);
    expect(defeatRival(p, r)).toBe(p);
    expect(challenge(p, r)).toEqual(invite);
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

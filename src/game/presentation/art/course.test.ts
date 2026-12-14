import { it, expect } from "vitest";
import { initialGameState } from "../../application/runtime";
import { camera } from "./course";
import { raceDistances } from "../../domain/racing/distances";
import { STAGE_END_M } from "../../domain/burnout/staging";
for (const [id, length] of Object.entries(raceDistances))
  it("finish beam alignment in " + id, () => {
    const s = initialGameState("prototype-rwd", id as keyof typeof raceDistances);
    for (const [w, h] of [
      [270, 400],
      [1100, 230],
    ]) {
      const end = camera({ ...s, vehicle: { ...s.vehicle, distanceM: STAGE_END_M + length } }, w, h);
      expect(end.nose).toBeCloseTo(end.finish);
    }
  });

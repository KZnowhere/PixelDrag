import { it, expect } from "vitest";
import { initialGameState } from "../../application/runtime";
import { camera } from "./course";
import { raceDistances } from "../../domain/racing/distances";
import { STAGE_END_M } from "../../domain/burnout/staging";
for (const [id, length] of Object.entries(raceDistances))
  it("finish beam alignment in " + id, () => {
    const s = initialGameState("kairo-d300-ec-2026", id as keyof typeof raceDistances);
    for (const [w, h] of [
      [270, 400],
      [1100, 230],
    ]) {
      const end = camera({ ...s, vehicle: { ...s.vehicle, distanceM: STAGE_END_M + length } }, w, h);
      expect(end.nose).toBeCloseTo(end.finish);
    }
  });

it("uses one world-to-screen projection throughout runoff in both orientations", () => {
  const s = initialGameState("kairo-d300-ec-2026");
  const postRace = {phase:"deceleration" as const,finishTick:100,resultsReady:true,runoffLengthM:600,completionReason:null};
  for(const [w,h] of [[270,400],[1100,230]]) {
    const state = {...s, tick:160, postRace, vehicle:{...s.vehicle,distanceM:STAGE_END_M+raceDistances.quarter+20,speedMps:45}};
    const view=camera(state,w,h);
    expect(view.nose-view.finish).toBeCloseTo(20*view.scale);
    expect(view.blend).toBe(1);
    expect(camera(state,w,h,false).blend).toBe(0);
    expect(camera({...state,settings:{...state.settings,reducedMotion:true}},w,h).blend).toBe(0);
  }
});

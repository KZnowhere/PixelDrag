import { expect, it } from "vitest";
import { axleBrakes, levelPitch, roadSuspension, stepSuspension } from "./suspension";
it("settles against spring force and recovers after unloading", () => {
  let pitch = levelPitch;
  for (let i = 0; i < 240; i++) pitch = stepSuspension(roadSuspension, pitch, 1500, 1250, 1/60);
  expect(pitch.transferTravelM).toBeCloseTo(1500 / roadSuspension.springRateNm, 5);
  for (let i = 0; i < 240; i++) pitch = stepSuspension(roadSuspension, pitch, 0, 1250, 1/60);
  expect(pitch.transferTravelM).toBeCloseTo(0, 5);
  const brake = axleBrakes(roadSuspension, .5);
  expect(brake.frontNm + brake.rearNm).toBe(3400);
  expect(brake.frontNm).toBeGreaterThan(brake.rearNm);
});

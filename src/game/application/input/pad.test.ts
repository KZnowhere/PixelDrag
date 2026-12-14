import { it, expect } from "vitest";
import { defaultSettings } from "../settings";
import { createInputController } from "./controller";
import { padAdapter } from "./pad";
it("keeps each trigger independent and never clears held keyboard sources", () => {
  const input = createInputController(),
    pad = padAdapter(input);
  const frame = [0, 0, 0, 0, 0, 1, 0.06, 0.56];
  pad.sample(frame, defaultSettings, true);
  const first = input.consumeFrame();
  expect(first.throttle).toBeCloseTo(0.5);
  expect(first.brake).toBe(0);
  expect(first.shifts).toEqual(["shiftUp"]);
  input.keyDown("KeyW");
  pad.sample(frame, defaultSettings, true);
  expect(input.consumeFrame()).toMatchObject({ throttle: 1, shifts: [] });
  pad.cancel();
  expect(input.consumeFrame().throttle).toBe(1);
  input.keyUp("KeyW");
  pad.sample(frame, defaultSettings, true);
  expect(input.consumeFrame().throttle).toBe(0);
  pad.sample([], defaultSettings, true);
  pad.sample(frame, { ...defaultSettings, padLayout: "swapped" }, true);
  expect(input.consumeFrame().brake).toBeCloseTo(0.5);
});

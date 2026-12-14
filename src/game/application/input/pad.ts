import type { InputController } from "./controller";
import type { GameSettings } from "../settings";

export const trim = (value: number, deadzone: number) => Math.max(0, (value - deadzone) / (1 - deadzone));
export function padAdapter(input: InputController) {
  const prefix = "gamepad:";
  let held = new Set<number>();
  let blocked = false;
  const release = () => {
    input.release(prefix+"aux");
    for (const key of ["throttle", "brake", "clutch", "shiftUp", "shiftDown"]) input.release(prefix + key);
  };
  return {
    cancel() {
      release();
      blocked = true;
    },
    sample(values: number[], settings: GameSettings, drive: boolean) {
      const down = new Set(values.flatMap((v, i) => (v > 0.5 ? [i] : [])));
      const tap = (i: number) => down.has(i) && !held.has(i);
      const swapped = settings.padLayout === "swapped";
      const axis = (i: number) => trim(values[i] ?? 0, settings.deadzone / 100);
      if (blocked && !down.size && !axis(6) && !axis(7)) blocked = false;
      const menu = {
        confirm: tap(0),
        back: tap(1),
        pause: tap(9),
        launch: tap(3),
        up: tap(12),
        down: tap(13),
        left: tap(14),
        right: tap(15),
      };
      if (drive && !blocked) {
        if (down.has(10)) input.auxiliary(prefix+"aux"); else input.release(prefix+"aux");
        input.analog(prefix + "throttle", "throttle", axis(swapped ? 6 : 7));
        input.analog(prefix + "brake", "brake", axis(swapped ? 7 : 6));
        input.analog(prefix + "clutch", "clutch", axis(2));
        for (const [action, key] of [
          ["shiftUp", swapped ? 4 : 5],
          ["shiftDown", swapped ? 5 : 4],
        ] as const) {
          if (tap(key)) input.press(prefix + action, action);
          if (!down.has(key)) input.release(prefix + action);
        }
      } else release();
      held = down;
      return blocked ? null : menu;
    },
  };
}

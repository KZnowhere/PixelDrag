import { compounds, thermalGripFactor, type Tire } from "../physics/tire";
import type { RaceTelemetry, RaceSample } from "./telemetry";

type Observation = Pick<
  RaceSample,
  "frontTempC" | "rearTempC" | "rpm" | "gear" | "throttle" | "accelerationMps2" | "etMs"
>;
type Run = Pick<RaceTelemetry, "frontFraction" | "wheelspinMs" | "shifts"> & {
  samples: readonly Observation[];
};
export function review(
  run: Run,
  etMs: number,
  rtMs: number,
  car: { frontTire: Tire; rearTire: Tire; revLimit: number; topGear: number },
) {
  const notes: string[] = [];
  const { samples, frontFraction, shifts } = run;
  if (rtMs > 500) notes.push("Reaction over 0.5 s · Practise the tree");
  if (run.wheelspinMs > etMs * 0.2) notes.push("Over 20% wheelspin · Ease launch torque");
  for (const axle of ["front", "rear"] as const) {
    if (axle === "front" ? frontFraction === 0 : frontFraction === 1) continue;
    const tire = axle === "front" ? car.frontTire : car.rearTire;
    const hot = samples.some((s) => {
      const temp = axle === "front" ? s.frontTempC : s.rearTempC;
      return temp > compounds[tire.compound].optimumC && thermalGripFactor(tire, temp) < 0.95;
    });
    if (hot) notes.push((axle === "front" ? "Front" : "Rear") + " tires overheated · Shorten burnout");
  }
  const limited = samples.filter((s) => s.rpm >= car.revLimit && s.throttle > 0.8);
  if (limited.some((s) => s.gear === car.topGear)) notes.push("Top gear hit limiter · Try taller gearing");
  else if (limited.length) notes.push("Rev limit reached · Try an earlier shift");
  if (shifts.some((s, i) => i > 0 && s.from > 0 && s.to > s.from && s.etMs - shifts[i - 1].etMs < 350))
    notes.push("Shifts under 0.35 s apart · Check ratios");
  const last = samples.filter((s) => s.etMs > etMs - 1000);
  if (
    last.length >= 8 &&
    last.every(
      (s) =>
        s.gear === car.topGear &&
        s.throttle > 0.95 &&
        s.accelerationMps2 < 0.3 &&
        s.rpm < car.revLimit * 0.95,
    )
  )
    notes.push("Acceleration under 0.3 m/s² · Compare wheel power");
  return notes.length ? notes : ["Check the splits against your best run"];
}

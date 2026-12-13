import { clamp } from "../powertrain/engine";
import { compounds, thermalGripFactor, wearGripFactor, type AxleState, type Tire } from "../physics/tire";

/** Feedback uses the same grip multipliers as the contact model, not a second heat model. */
export function tirePreparation(tire: Tire, axle: AxleState) {
  const optimumC = compounds[tire.compound].optimumC;
  const thermal = thermalGripFactor(tire, axle.temperatureC);
  const wear = wearGripFactor(axle.wear);
  const status = thermal >= .95 - 1e-9 ? "optimal" : axle.temperatureC < optimumC ? "cold" : "overheated";
  return Object.freeze({
    compound: tire.compound, optimumC,
    optimalMinC: optimumC - .05 / .005, optimalMaxC: optimumC + .05 / .012,
    status, thermalGrip: thermal, wearGrip: wear, preparationGrip: thermal * wear,
    // Visual-only normalized feedback, from actual contact slip power. No physics effect.
    smokeIntensity: clamp((axle.slipPowerW ?? 0) / 40000, 0, 1),
  });
}

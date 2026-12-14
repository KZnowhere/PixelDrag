import { radiusM } from "../physics/tire";
import type { PhysicsSetup } from "../physics/vehicle";

/** Gameplay controller for the closed-course shutdown area. No timing or reward writes. */
export const RUNOFF_COAST_TICKS = 30;
export const RUNOFF_BRAKE_RAMP_TICKS = 45;
export const RUNOFF_MAX_TICKS = 7200; // fault guard only, not a normal stopping condition
export const RUNOFF_REST_SPEED_MPS = .1;
export const RUNOFF_REST_WHEEL_RAD_S = .5;

export function runoffAtRest(speedMps: number, frontOmega: number, rearOmega: number): boolean {
  return Math.abs(speedMps) <= RUNOFF_REST_SPEED_MPS &&
    Math.abs(frontOmega) <= RUNOFF_REST_WHEEL_RAD_S && Math.abs(rearOmega) <= RUNOFF_REST_WHEEL_RAD_S;
}

/** Conservative visual runway estimate, not a position limit or braking distance guarantee. */
export function planRunoffLength(speedMps: number, brakeCapabilityMps2: number, roadGrip: number): number {
  if (![speedMps, brakeCapabilityMps2, roadGrip].every(Number.isFinite) || brakeCapabilityMps2 <= 0 || roadGrip < 0)
    throw new RangeError("Invalid runoff estimate");
  const speed = Math.max(0, speedMps);
  const decel = Math.max(.25, Math.min(3, brakeCapabilityMps2 * .5, roadGrip * 3));
  return Math.max(100, Math.ceil((speed * 1.25 + speed * speed / (2 * decel) + 50) / 100) * 100);
}

/** Extend the virtual road rather than clamping the vehicle or forcing a stop at its end. */
export function extendRunoffLength(plannedM: number, travelM: number, remainingM: number): number {
  return Math.max(plannedM, Math.ceil((Math.max(0, travelM) + remainingM) / 100) * 100);
}

export function runoffPedals(ageTicks: number, speedMps: number, brakeCapabilityMps2: number) {
  if (!Number.isSafeInteger(ageTicks) || ageTicks < 0 || !Number.isFinite(speedMps) ||
      !Number.isFinite(brakeCapabilityMps2) || brakeCapabilityMps2 <= 0) throw new RangeError("Invalid runoff input");
  const braking = ageTicks >= RUNOFF_COAST_TICKS;
  const ramp = Math.min(1, Math.max(0, (ageTicks - RUNOFF_COAST_TICKS + 1) / RUNOFF_BRAKE_RAMP_TICKS));
  // Aim for moderate deceleration; actual force remains limited by brakes, tires and road.
  const target = Math.min(1, Math.max(.25, 4.5 / brakeCapabilityMps2));
  const brake = braking ? (Math.abs(speedMps) < 1 ? Math.max(.35, target * ramp) : target * ramp) : 0;
  return { throttle: 0, brake, clutch: braking ? 1 : 0, shifts: [] as const,
    automatic: false, stopAtRest: braking };
}

/** Identical capability estimate for the player and the opponent's actual fitted setup. */
export function runoffBrakeCapability(setup: PhysicsSetup): number {
  const radius = (radiusM(setup.frontTire) + radiusM(setup.rearTire)) / 2;
  return setup.suspension.maxBrakeTorqueNm / (setup.powertrain.massKg * radius);
}

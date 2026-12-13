/** Renderer-independent pre-race lifecycle. No tire or drivetrain physics here. */
export const BURNOUT_MAX_TICKS = 600; // 10 seconds at the current 60 Hz runtime
export const REST_SPEED_MPS = .1;
export const REST_WHEEL_RAD_S = .5;
export type BurnoutPhase = "idle" | "ready" | "active" | "completed" | "skipped" | "cancelled";
export type BurnoutReason = "manual" | "timeLimit" | "skipped" | "cancelled" | "pause" | "visibility" | "timeDropped";
export interface BurnoutState {
  readonly phase: BurnoutPhase;
  readonly elapsedTicks: number;
  readonly reason: BurnoutReason | null;
}
export type BurnoutCommand = "prepare" | "begin" | "tick" | "finish" | "skip" | "cancel" | "pause" | "visibility" | "timeDropped";
const make = (phase: BurnoutPhase, elapsedTicks = 0, reason: BurnoutReason | null = null): BurnoutState =>
  Object.freeze({ phase, elapsedTicks, reason });
export const idleBurnout = make("idle");
export const isBurnoutOpen = (state: BurnoutState) => state.phase === "ready" || state.phase === "active";

export function canPrepareBurnout(status: "paused" | "running", state: BurnoutState,
    vehicle: { speedMps: number; front: { omega: number }; rear: { omega: number } }): boolean {
  return status === "paused" && state.phase === "idle" &&
    Math.abs(vehicle.speedMps) <= REST_SPEED_MPS && Math.abs(vehicle.front.omega) <= REST_WHEEL_RAD_S &&
    Math.abs(vehicle.rear.omega) <= REST_WHEEL_RAD_S;
}
/** Invalid user commands are no-ops. Interruptions terminate an open session, never auto-resume it. */
export function transitionBurnout(state: BurnoutState, command: BurnoutCommand): BurnoutState {
  switch (command) {
    case "prepare": return state.phase === "idle" ? make("ready") : state;
    case "begin": return state.phase === "ready" ? make("active") : state;
    case "tick": {
      if (state.phase !== "active") return state;
      const elapsed = state.elapsedTicks + 1;
      return elapsed >= BURNOUT_MAX_TICKS ? make("completed", BURNOUT_MAX_TICKS, "timeLimit") : make("active", elapsed);
    }
    case "finish": return state.phase === "active" ? make("completed", state.elapsedTicks, "manual") : state;
    case "skip": return state.phase === "ready" ? make("skipped", 0, "skipped") : state;
    case "cancel": return isBurnoutOpen(state) ? make("cancelled", state.elapsedTicks, "cancelled") : state;
    case "pause":
    case "visibility":
    case "timeDropped": return isBurnoutOpen(state) ? make("cancelled", state.elapsedTicks, command) : state;
  }
}

export const STEP_MS = 1000 / 60;
export const MAX_STEPS = 8;
export const MAX_FRAME_MS = 250;
const EPSILON = 1e-7;

export class FixedStepClock {
  private remainder = 0;
  constructor(private readonly catchUp: "drop" | "retain" = "drop") {}

  get pendingSteps() { return Math.floor((this.remainder + EPSILON) / STEP_MS); }
  reset(): void { this.remainder = 0; }
  advance(deltaMs: number, step: () => void) {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) throw new RangeError("Invalid frame delta");
    const accepted = this.catchUp === "retain" ? deltaMs : Math.min(deltaMs, MAX_FRAME_MS);
    let droppedMs = deltaMs - accepted;
    this.remainder += accepted;
    let steps = 0;
    while (this.remainder + EPSILON >= STEP_MS && steps < MAX_STEPS) {
      this.remainder = Math.max(0, this.remainder - STEP_MS);
      steps++;
      step();
    }
    if (this.catchUp === "drop" && this.remainder + EPSILON >= STEP_MS) {
      const dropped = Math.min(this.remainder, Math.floor((this.remainder + EPSILON) / STEP_MS) * STEP_MS);
      this.remainder -= dropped;
      droppedMs += dropped;
    }
    return Object.freeze({ steps, droppedMs, alpha: Math.min(1, this.remainder / STEP_MS) });
  }
}

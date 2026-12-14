import type { PhysicsState } from "../../domain/physics/vehicle";
import type { AxleState } from "../../domain/physics/tire";
import type { PowertrainState } from "../../domain/powertrain/assembly";
import { WHEELSPIN_THRESHOLD } from "../../domain/racing/telemetry";
import { type Look, body, wheel } from "./car";
import { manifests, ppm } from "./manifest";
import { brush } from "./pixels";

export const wheelStep = (angle: number, omega: number, seconds: number) =>
  (angle + omega * seconds) % (2 * Math.PI);
export const smokeAt = (axle: AxleState) =>
  axle.slip > WHEELSPIN_THRESHOLD && axle.omega > 4 && (axle.slipPowerW ?? 0) > 100;
export class CarAnimation {
  private lastKey = "";
  private shell?: HTMLCanvasElement;
  private wheels = new Map<string, HTMLCanvasElement>();
  private angles = { front: 0, rear: 0 };
  step(v: PhysicsState, dt: number) {
    for (const axle of ["front", "rear"] as const)
      this.angles[axle] = dt ? wheelStep(this.angles[axle], v[axle].omega, dt) : 0;
  }
  draw(
    ctx: CanvasRenderingContext2D,
    id: string,
    look: Look,
    v: PhysicsState,
    p: PowertrainState,
    x: number,
    y: number,
    scale: number,
    tick: number,
    details: boolean,
    particles: number,
  ) {
    const m = manifests[id] ?? manifests["prototype-rwd"],
      ratio = scale / ppm;
    const key = id + JSON.stringify(look);
    if (this.lastKey !== key) {
      this.shell = body(m, look);
      this.wheels.clear();
      this.lastKey = key;
    }
    const left = Math.round(x - m.width * ratio),
      ground = Math.round(y);
    if (x < -40 || left > ctx.canvas.width + 40) return;
    const { oval, rect, glow } = brush(ctx);
    const pitch = -Math.atan2(v.pitch.transferTravelM * 2, m.wheelbaseM);
    const rpm = p.engine.rpm;
    const bounce = details && tick && Math.sin((tick * rpm) / 572) > 0.72 ? 1 : 0;
    ctx.save();
    ctx.translate(left, ground);
    ctx.scale(ratio, ratio);
    oval("#07091ce3", m.width / 2, 1, m.width * 0.54, 5);
    ctx.save();
    ctx.translate(m.width / 2, bounce + (p.gearbox.shiftRemainingS > 0 ? 1 : 0));
    ctx.rotate(pitch);
    ctx.translate(-m.width / 2, 0);
    ctx.drawImage(this.shell!, -32, -m.height - 12);
    if (details) {
      const tail = m.attachments.taillight.y - m.height;
      glow(2, tail, v.accelerationMps2 < -1 ? 42 : 16, "#ff1639c0", 10);
      if (p.engine.boostPa > 20000) glow(-5, -8, 13, "#516ffbad", 6);
      if (p.engine.throttle > 0.5 && rpm > 2200 && (tick % 7 < 2 || p.gearbox.shiftRemainingS > 0)) {
        rect("#ec5d32", -15, -9, 12, 3);
        rect("#ffea78", -10, -8, 7, 2);
      }
    }
    ctx.restore();
    for (const name of ["front", "rear"] as const) {
      const a = m[name],
        r = a.radius,
        axle = v[name],
        phase = Math.round((this.angles[name] * 24) / Math.PI);
      const k = r + "-" + phase;
      if (!this.wheels.has(k)) this.wheels.set(k, wheel(r, phase, look));
      const compression = Math.round(Math.max(0, v.pitch.transferTravelM * (name === "rear" ? 1 : -1) * 14));
      ctx.drawImage(this.wheels.get(k)!, a.center.x - r, -2 * r + compression, r * 2 + 1, 2 * r + 1 - compression);
      if (smokeAt(axle)) {
        for (let i = 0; i < Math.round(((details ? 17 : 4) * particles) / 100); i++) {
          const t = (tick + i * 9) % 37;
          oval(
            "#e0efff40",
            a.center.x - r * 0.55 - t * 1.6,
            -t * 0.85 + Math.sin(i * 127) * 6,
            4 + t * 0.53,
            4 + t * 0.39,
          );
        }
      }
    }
    ctx.restore();
  }
}

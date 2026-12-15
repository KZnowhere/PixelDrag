import type { PhysicsState } from "../../domain/physics/vehicle";
import type { AxleState } from "../../domain/physics/tire";
import type { PowertrainState } from "../../domain/powertrain/assembly";
import { WHEELSPIN_THRESHOLD } from "../../domain/racing/telemetry";
import { type Look, body, axleWheel, bodyOffset } from "./car";
import { manifests, ppm } from "./manifest";
import { brush } from "./pixels";
import { resolveLook, bodyTextureKey, wheelTextureKey, wheelPlacement, wheelFrame } from "./visualLayout";

export const wheelStep = (angle: number, omega: number, seconds: number) =>
  (angle + omega * seconds) % (2 * Math.PI);
// Keep a ten-spoke face below half a spoke pitch per 30 Hz paint. Low speed
// is literal, then the displayed angular velocity approaches one frame per tick.
// This second phase belongs to the cosmetic raster only.
export function rimStep(angle: number, omega: number, seconds: number) {
  const speed = Math.abs(omega);
  const visible = speed < 3 ? speed : 3 + 4.7 * (1 - Math.exp(-(speed - 3) / 4.7));
  return wheelStep(angle, Math.sign(omega) * visible, seconds);
}
export const smokeAt = (axle: AxleState) =>
  axle.slip > WHEELSPIN_THRESHOLD && axle.omega > 4 && (axle.slipPowerW ?? 0) > 100;
export class CarAnimation {
  private lastKey = "";
  private shell?: HTMLCanvasElement;
  private wheels = new Map<string, HTMLCanvasElement>();
  private wheelKeys = {front:"",rear:""};
  private angles = { front: 0, rear: 0 };
  private rimAngles = { front: 0, rear: 0 };
  private crank = 0;
  step(v: PhysicsState, dt: number, rpm = 0) {
    this.crank = dt ? wheelStep(this.crank, rpm * Math.PI / 30, dt) : 0;
    for (const axle of ["front", "rear"] as const) {
      this.rimAngles[axle] = dt ? rimStep(this.rimAngles[axle], v[axle].omega, dt) : 0;
      this.angles[axle] = dt ? wheelStep(this.angles[axle], v[axle].omega, dt) : 0;
    }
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
    braking = false,
    diesel = false,
  ) {
    const m = manifests[id];
    if (!m) return;
    look = resolveLook(m,look);
    const ratio = scale / ppm;
    const key = bodyTextureKey(m,look);
    if (this.lastKey !== key) {
      this.shell = body(m, look);
      this.lastKey = key;
    }
    const left = Math.round(x - m.width * ratio),
      ground = Math.round(y);
    if (x < -40 || left > ctx.canvas.width + 40) return;
    const { oval, rect, glow } = brush(ctx);
    const pitch = -Math.atan2(v.pitch.transferTravelM * 2, m.wheelbaseM);
    const rpm = p.engine.rpm;
    const phase = m.pickup ? Math.sin(this.crank * 2) : Math.sin((tick * rpm) / 572);
    const bounce = details && tick && phase > (m.pickup && diesel ? .5 : .72) ? 1 : 0;
    ctx.save();
    ctx.translate(left, ground);
    ctx.scale(ratio, ratio);
    oval("#07091ce3", m.width / 2, 1, m.width * 0.54, 5);
    ctx.save();
    const pivotX = m.pickup ? m.pivot.x : m.width / 2;
    const pivotY = m.pickup ? m.pivot.y - m.height : 0;
    ctx.translate(pivotX, pivotY + bodyOffset(m, look) + bounce + (p.gearbox.shiftRemainingS > 0 ? 1 : 0));
    ctx.rotate(pitch);
    ctx.translate(-pivotX, -pivotY);
    // Dark wheel wells stay behind the wheels through pitch and ride-height travel.
    if (m.pickup) for (const a of [m.front, m.rear]) oval("#101620", a.center.x, -a.radius, a.radius);
    ctx.drawImage(this.shell!, -32, -m.height - 12);
    if (m.pickup) {
      const { headlight, taillight, exhaust, sideExit } = m.attachments;
      const pipe = look.pipe === 2 && sideExit ? sideExit : exhaust;
      if (braking) {
        rect("#ffbfa8", taillight.x - 1, taillight.y - m.height - 3, 2, 6);
        rect("#ff332d", 98, 4 - m.height, 2, 3);
      }
      if (details) {
        glow(headlight.x + 6, headlight.y - m.height, 28, "#a8f4ffb0", 6);
        glow(taillight.x, taillight.y - m.height, braking ? 36 : 12, "#ff233ec0", 11);
        if (diesel && p.engine.throttle > .55 && p.engine.torqueNm > 0) {
          const haze = Math.max(0, p.engine.throttle - p.engine.boostPa / 170000);
          for (let i = 0; i < Math.round(haze * particles * .07); i++) {
            const age = (tick + 5 * i) % 24;
            oval("#25304656", pipe.x - age, pipe.y - m.height + 3 - age * .4, 2 + age / 4);
          }
        }
      }
    } else {
      const tail = m.attachments.taillight;
      // Brake lights follow the actual applied pedal, including low-graphics mode.
      if (braking) rect("#ff514b", tail.x - 1, tail.y - m.height - 1, 3, 4);
      if (details) {
        glow(2, tail.y - m.height, braking ? 42 : 16, "#ff1639c0", 10);
        if (p.engine.boostPa > 20000) glow(-5, -8, 13, "#516ffbad", 6);
        if (p.engine.throttle > 0.5 && rpm > 2200 && (tick % 7 < 2 || p.gearbox.shiftRemainingS > 0)) {
          rect("#ec5d32", -15, -9, 12, 3);
          rect("#ffea78", -10, -8, 7, 2);
        }
      }
    }
    ctx.restore();
    for (const name of ["front", "rear"] as const) {
      const a = m[name],
        r = a.radius,
        axle = v[name],
        phase = wheelFrame(look.rims?.[name] ? this.rimAngles[name] : this.angles[name]);
      const key = wheelTextureKey(m,name,look);
      if (this.wheelKeys[name] !== key) {
        for (const k of this.wheels.keys()) if (k.startsWith(name+":")) this.wheels.delete(k);
        this.wheelKeys[name] = key;
      }
      const k = name + ":" + phase;
      if (!this.wheels.has(k)) this.wheels.set(k, axleWheel(m, name, phase, look));
      const compression = Math.max(0, v.pitch.transferTravelM * (name === "rear" ? 1 : -1) * 14);
      const placement = wheelPlacement(m,name,compression);
      ctx.drawImage(this.wheels.get(k)!, placement.x, placement.y, placement.width, placement.height);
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

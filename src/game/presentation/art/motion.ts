import { exhaustRoute } from "./body/exhaust";
import {groundShadow,type LightRig} from "./materials";
import type { PhysicsState } from "../../domain/physics/vehicle";
import type { AxleState } from "../../domain/physics/tire";
import type { PowertrainState } from "../../domain/powertrain/assembly";
import { WHEELSPIN_THRESHOLD } from "../../domain/racing/telemetry";
import { type Look, vehicleBody, vehicleWheel, bodyOffset } from "./car";
import { manifests, ppm } from "./manifest";
import { brush } from "./pixels";
import { resolveLook, wheelPlacement, wheelFrame } from "./visualLayout";

export const wheelStep = (angle: number, omega: number, seconds: number) =>
  (angle + omega * seconds) % (2 * Math.PI);
// Bound the exposure width of one shutter sample to avoid aliasing fine spokes.
// The rendered hub phase always integrates the actual axle angular velocity.
export function rimStep(angle: number, omega: number, seconds: number) {
  const speed = Math.abs(omega);
  const visible = speed < 3 ? speed : 3 + 4.7 * (1 - Math.exp(-(speed - 3) / 4.7));
  return wheelStep(angle, Math.sign(omega) * visible, seconds);
}
export const smokeAt = (axle: AxleState) =>
  axle.slip > WHEELSPIN_THRESHOLD && axle.omega > 4 && (axle.slipPowerW ?? 0) > 100;
export class CarAnimation {
  private angles = { front: 0, rear: 0 };
  private crank = 0;
  step(v: PhysicsState, dt: number, rpm = 0) {
    this.crank = dt ? wheelStep(this.crank, rpm * Math.PI / 30, dt) : 0;
    for (const axle of ["front", "rear"] as const) {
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
    light:LightRig="professional",
    density:1|2=details?2:1,
  ) {
    const m = manifests[id];
    if (!m) return;
    look = resolveLook(m,look);
    const ratio = scale / ppm;
    const left = Math.round(x - m.width * ratio),
      ground = Math.round(y);
    if (x < -40 || left > ctx.canvas.width + 40) return;
    const { oval, rect, glow } = brush(ctx);
    const pitch = -Math.atan2(v.pitch.transferTravelM * 2, m.wheelbaseM);
    const rpm = p.engine.rpm;
    const phase = m.pickup ? Math.sin(this.crank * 2) : Math.sin((tick * rpm) / 572);
    const bounce = details && tick ? phase*(diesel ? .28 : .15) : 0;
    const shift = details ? Math.min(1,p.gearbox.shiftRemainingS*10) : 0;
    ctx.save();
    ctx.translate(left, ground);
    ctx.scale(ratio, ratio);
    if(details && particles>0 && v.speedMps>22){
      const velocity=Math.min(1,(v.speedMps-22)/45);
      for(let j=0;j<Math.round(velocity*particles*.09);j++){
        const t=(tick*3+j*17)%51;
        rect(j%3?"#bdedff49":"#f0556a56",-t*2-ratio,-7-(j*13)%32,velocity*(5+t),1);
      }
    }
    const {outlets}=exhaustRoute(look);
    // Refract a few narrow bands of the scenery immediately behind a loaded exhaust.
    if(details && particles && diesel && p.engine.throttle>.5 && p.engine.torqueNm>0 && left>40) {
      const h=Math.max(1,Math.ceil(2*ratio)), w=Math.round(26*ratio);
      ctx.save();ctx.resetTransform();
      for(const outlet of outlets) for(let i=0;i<4;i++){
        const x=left+Math.round(outlet.x*ratio);
        const y=ground-Math.round((m.height-outlet.y+2*i)*ratio);
        ctx.drawImage(ctx.canvas,x-w,y,w,h,x-w+Math.sin(.4*tick+i)*ratio,y,w,h);
      }
      ctx.restore();
    }
    groundShadow(ctx,m,details);
    ctx.save();
    const pivotX = m.pickup ? m.pivot.x : m.width / 2;
    const pivotY = m.pickup ? m.pivot.y - m.height : 0;
    ctx.translate(pivotX, pivotY + bodyOffset(m, look) + bounce + shift);
    ctx.rotate(pitch);
    ctx.translate(-pivotX, -pivotY);
    // Dark wheel wells stay behind the wheels through pitch and ride-height travel.
    if (m.pickup) for (const a of [m.front, m.rear]) oval("#101620", a.center.x, -a.radius, a.radius);
    ctx.drawImage(vehicleBody(m,look,density,light), -32, -m.height - 12, m.width+48,m.height+16);
    if (m.pickup) {
      const { headlight, taillight } = m.attachments;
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
            for (const pipe of outlets) oval("#25304656", pipe.x + age * pipe.dx, pipe.y - m.height + age * pipe.dy, 2 + age / 4);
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
        phase = wheelFrame(this.angles[name]);
      const compression = Math.max(0, v.pitch.transferTravelM * (name === "rear" ? 1 : -1) * 14);
      const placement = wheelPlacement(m,name,compression);
      const grid=ratio<.88?1:density;
      const drawPhase=(index:number)=>ctx.drawImage(vehicleWheel(m,name,index,look,grid),
        placement.x,placement.y,placement.width,placement.height);
      drawPhase(phase);
      // Integrate a short trailing exposure of the same geometry at speed.
      if(details && Math.abs(axle.omega)>12) {
        const sweep=rimStep(0,axle.omega,1/60);
        const weight=Math.min(.4,(Math.abs(axle.omega)-12)/100);
        ctx.save();
        for(const i of [1,2,3]){
          ctx.globalAlpha=weight*(1-i*.13);
          drawPhase(wheelFrame(this.angles[name]-sweep*i));
        }
        ctx.restore();
      }
      // Loose rubber follows a loaded contact patch at launch and during a shift.
      const spin=smokeAt(axle);
      if(details && particles && axle.slipPowerW && axle.slipPowerW>150 && axle.omega>0 &&
          (spin || v.speedMps<10 || p.gearbox.shiftRemainingS>0)) {
        const load=Math.min(1,axle.slipPowerW/4500);
        for(let i=0;i<Math.ceil(particles*.08*load);i++){
          const age=(tick+i*13)%19;
          rect(i%2?"#938278ab":"#181933bd",a.center.x-7-age*1.7,-Math.sin(age/6)*load*(i+2),1+age*.08,1);
        }
      }
      if (spin) {
        for (let i = 0; i < Math.round(((details ? 17 : 4) * particles) / 100); i++) {
          const t = (tick + i * 9) % 37;
          if(details){
            const power=Math.min(1,(axle.slipPowerW??0)/15000);
            const dx=a.center.x-r*.52-t*(1.5+Math.min(.9,v.speedMps*.03));
            const dy=-t*(.42+power*.38)+Math.sin(i*127)*4;
            const size=3+t*(.34+power*.21);
            ctx.globalAlpha=(1-t/37)*.65;
            oval("#7083a985",dx+2,dy+2,size*1.3,size*.78);
            oval("#e3f3ff9e",dx,dy,size,size*.84);
            oval("#f9ffff6b",dx-size*.4,dy-size*.35,size*.76,size*.5);
            if(t<13)rect("#1b2337",dx-t,-Math.sin(t*.23)*6,2);
            ctx.globalAlpha=1;
            continue;
          }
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

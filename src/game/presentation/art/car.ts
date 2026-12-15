import { groundShadow, illuminate, reflection, type LightRig } from "./materials";
import { wheelHD } from "./wheelHD";
import { cache } from "./assets";
import { drawRim, rimRadius } from "./rims";
import type { Rim } from "../../domain/parts/wheels";
import { pickupWheel } from "./d300Wheels";
import { pickupBody } from "./d300";
import { brush, surface, type Density } from "./pixels";
import type { Manifest } from "./manifest";

export const paints = [
  ["#eefff5", "#afffd7", "#39eed1", "#17b3b1", "#117f96", "#184368"],
  ["#ffffff", "#f3f6ff", "#cdd9f1", "#94a2bc", "#586c90", "#334160"],
  ["#fff8d4", "#ffe675", "#ff982c", "#ed4f25", "#ad252b", "#762038"],
  ["#ffd8f3", "#ff86a7", "#ff315e", "#c81448", "#8f1641", "#541341"],
  ["#cdffff", "#7cedff", "#3886ff", "#3153d8", "#2d3196", "#1a2261"],
  ["#f4dcff", "#e69aff", "#ae67ff", "#8231db", "#522394", "#27154c"],
];
export type { Look } from "./visualLayout";
import { bodyTextureKey, wheelTextureKey, resolveLook, wheelLook, wheelPlacement, type Look } from "./visualLayout";
const ink = "#06091b",
  metal = "#4c5981",
  silver = "#adcaef",
  white = "#f6ffff";
/** Only authored model artwork is renderable. Never draw a category placeholder. */
export function body(m: Manifest, look: Look, density:Density=1) {
  if (!m.pickup) throw new Error("Missing authored vehicle body renderer: " + m.vehicleId);
  return pickupBody(m, look, paints[look.paint ?? 1] ?? paints[1], density);
}

export function wheel(r: number, frame: number, look: Look, selected?: Rim) {
  const ctx = surface(2 * r + 1, 2 * r + 1),
    { oval, rect, line } = brush(ctx);
  const rim = r - (look.compound === 2 ? 6 : look.compound ? 5 : 3) + (look.offset ?? 0);
  const color = [silver, "#ffb534", white, "#ff5887"][look.wheel ?? 0] ?? silver;
  oval(ink, r, r, r);
  oval("#22243b", r, r, r - 1);
  oval("#111427", r, r, r - 2);
  if (selected) {
    ctx.translate(r,r);
    drawRim(ctx, selected, rimRadius(selected,r,rim), frame);
    return ctx.canvas;
  }
  oval(color, r, r, rim);
  oval(metal, r, r, rim - 1);
  oval(ink, r, r, rim - 2);
  oval("#3c455d", r, r, rim - 4);
  rect("#e62645", r - rim + 3, r - 3, 3, 6);
  const count = [6, 8, 5, 4][look.wheel ?? 0] ?? 6;
  for (let i = 0; i < count; i++) {
    const angle = 2 * Math.PI * (i / count + frame / 48);
    const x = r + Math.sin(angle) * (rim - 1),
      y = r + Math.cos(angle) * (rim - 1);
    line(metal, r, r, x, y, 2);
    line(color, r - 1, r - 1, x - 1, y - 1, 2);
    line(white, r, r, x, y);
    if (!look.compound) rect(metal, r + Math.sin(angle) * (r - 1), r + Math.cos(angle) * (r - 1));
  }
  oval(ink, r, r, 3);
  oval(color, r, r, 2);
  oval(ink, r, r, 1);
  rect(white, r - 1, r - 2, 2);
  return ctx.canvas;
}

export function axleWheel(m: Manifest, name: "front" | "rear", frame: number, look: Look) {
  return m.pickup ? pickupWheel(frame, look, name === "front") : wheel(m[name].radius, frame, wheelLook(look, name), look.rims?.[name]);
}
export const bodyOffset = (m: Manifest, look: Look) =>
  m.pickup ? Math.round(-((look.heightMm ?? 0) * m.ppm) / 1000) : 0;

// Share raster layers between the bay and the strip. Camera and suspension
// transforms are applied to the composed layers, never baked into the cache.
const shells = cache<HTMLCanvasElement>(10);
const wheels = cache<HTMLCanvasElement>(192);
export function vehicleBody(m: Manifest, look: Look, density: Density, light:LightRig="garage") {
  return shells(light + density + bodyTextureKey(m,look), () => {
    const canvas = body(m,look,density);
    if(density>1) illuminate(canvas.getContext("2d")!,m,look,light);
    return canvas;
  });
}
export function vehicleWheel(m: Manifest, name: "front"|"rear", frame: number, look: Look, density: Density) {
  return wheels([density,frame,wheelTextureKey(m,name,look)].join(":"), () => density === 1 ? axleWheel(m,name,frame,look) : wheelHD(m,name,frame,look,density));
}
export function showcase(m: Manifest, look: Look, driver: boolean, density: Density = 3, light:LightRig=driver?"water":"garage") {
  look = resolveLook(m, look);
  const { width: w, height: h } = m,
    ctx = surface(w + 90, h + 78, density);
  const { rect, oval, line, glow } = brush(ctx);
  const baseline = h + 36;
  ctx.translate(40, baseline);
  groundShadow(ctx,m,true);
  const offset = bodyOffset(m, look);
  if (m.pickup) for (const a of [m.front, m.rear]) oval("#101620", a.center.x, -a.radius + offset, a.radius);
  ctx.drawImage(vehicleBody(m, look, density, light), -32, -h - 12 + offset, w+48,h+16);
  for (const name of ["front", "rear"] as const) {
    const a = wheelPlacement(m,name);
    ctx.drawImage(vehicleWheel(m, name, look.rims?.[name] ? 0 : 1, look, density), a.x, a.y, a.width, a.height);
  }
  const lamp = m.attachments.taillight;
  glow(m.pickup ? lamp.x : 1, lamp.y - h + offset, 27, "#ff095486", 15);
  glow(-4, lamp.y - h + offset, 32, "#ff2941bd", 2.5);
  glow(m.pickup ? m.attachments.headlight.x : w - 7, m.attachments.headlight.y - h + offset, 27, "#9bffff90", 7);
  if (driver) {
    ctx.save();
    ctx.translate(w + 10, -87);
    oval("#020616cc", 8, 87, 14, 2);
    rect(ink, -1, 44, 19, 41);
    rect("#283d60", 0, 46, 16, 35);
    line(ink, 8, 55, 6, 82, 3);
    rect("#50698c", 1, 49, 2, 29);
    rect("#14243c", 12, 51, 4, 31);
    rect(ink, -5, 83, 11, 4);
    rect(ink, 10, 83, 11, 4);
    rect(white, -5, 85, 11, 2);
    rect(white, 10, 85, 11, 2);
    rect("#ac5c52", 5, 12, 8, 8);
    rect("#ffa56c", 2, 2, 13, 12);
    rect("#ffcd96", 0, 8, 11, 6);
    rect(ink, 4, 8, 2, 2);
    rect("#b86247", 10, 9, 5, 6);
    rect(ink, 0, 0, 16, 6);
    rect(ink, 12, 4, 6, 9);
    rect("#42314f", 4, -2, 10, 4);
    rect(ink, -4, 4, 16, 2);
    rect("#ff3a61", 0, 2, 10, 2);
    rect(ink, -3, 20, 23, 28);
    rect("#7794ba", -2, 21, 21, 26);
    rect("#dbe9ff", 0, 18, 16, 27);
    rect(white, -2, 22, 10, 20);
    rect("#536888", 6, 17, 12, 3);
    rect(white, 7, 16, 12, 2);
    rect("#ff3159", 1, 26, 7, 3);
    rect(ink, 14, 23, 9, 21);
    rect("#dbe9ff", 15, 22, 6, 19);
    rect("#ffa56c", 16, 41, 5, 6);
    rect("#aaaed1", 15, 35, 6, 4);
    rect(white, 15, 23, 3, 10);
    ctx.restore();
  }
  reflection(ctx,density,baseline);
  return ctx.canvas;
}

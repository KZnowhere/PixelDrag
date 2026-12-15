import { drawRim, rimRadius } from "./rims";
import type { Rim } from "../../domain/parts/wheels";
import { pickupWheel } from "./d300Wheels";
import { pickupBody } from "./d300";
import { brush, surface, random } from "./pixels";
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
import { resolveLook, wheelLook, wheelPlacement, type Look } from "./visualLayout";
const ink = "#06091b",
  metal = "#4c5981",
  silver = "#adcaef",
  white = "#f6ffff";
export function body(m: Manifest, look: Look) {
  if (m.pickup) return pickupBody(m, look, paints[look.paint ?? 1] ?? paints[1]);
  const { width: w, height: h, profile, front, rear, belt: b } = m;
  const ctx = surface(w + 48, h + 16);
  ctx.translate(32, 12);
  const { line, poly, rect, oval } = brush(ctx);
  const [a, c, d, e] = profile.map((x) => Math.round(w * x));
  const [, , , , , drop, palette] = profile;
  const [shine, sky, base, mid, lower, dark] = paints[look.paint ?? palette] ?? paints[0];
  const truck = /truck|pickup/.test(m.assetId),
    classic = /classic|muscle/.test(m.assetId);
  const bottom = h - (truck ? 12 : 4),
    nose = b + drop,
    skirt = look.kit ?? 1;
  // Underside, painted shell and stepped rocker shading.
  rect(ink, 5, b + 10, w - 10, bottom - b - 9);
  poly(
    ink,
    1,
    b,
    d,
    b,
    a - 7,
    2,
    a,
    0,
    c,
    0,
    c + 6,
    2,
    e + 2,
    b - 1,
    w - 15,
    nose - 5,
    w - 3,
    nose + 1,
    w,
    nose + 8,
    w - 2,
    bottom - 10,
    w,
    bottom,
    2,
    bottom,
    0,
    bottom - 6,
    2,
    bottom - 13,
  );
  poly(
    base,
    3,
    b + 1,
    d + 2,
    b,
    a - 5,
    3,
    a,
    2,
    c,
    2,
    c + 5,
    4,
    e,
    b + 1,
    w - 15,
    nose - 3,
    w - 4,
    nose + 2,
    w - 2,
    nose + 7,
    w - 4,
    bottom - 4,
    3,
    bottom - 3,
  );
  rect(mid, 4, Math.max(b + 10, nose + 4), w - 8, bottom - Math.max(b + 10, nose + 4) - 5);
  rect(lower, 3, bottom - 15, w - 6, 10);
  rect(dark, 3, bottom - 9, w - 6, 7);
  rect(sky, a - 2, 1, c - a + 3, 2);
  line(shine, a - 2, 1, c - 4, 1);
  line(sky, d, b, a - 5, 3, 2);
  if (truck) {
    rect(ink, 3, b, w * 0.31, 2);
    rect(dark, d - 3, b + 2, 1, bottom - b - 5);
  }
  // Raked windshield, reflections, quarter light and B pillar.
  const pillar = Math.round((a + c) * 0.5);
  poly(ink, d + 6, b - 1, a - 3, 4, c + 4, 4, e - 1, b + 1);
  poly("#1b2d52", d + 10, b - 3, a - 1, 6, c + 3, 6, e - 8, b - 2);
  poly("#0c142d", a - 4, b - 2, a + 8, 6, c + 2, 6, e - 12, b - 2);
  poly("#283d65", pillar + 5, 6, pillar + 16, 6, pillar + 7, b - 3, pillar - 4, b - 3);
  line("#5c82a7", a, 5, c + 1, 5);
  if (look.cage) {
    line(silver, a, 6, pillar, b - 2);
    line(silver, a, b - 3, pillar, 6);
  }
  line(ink, pillar, 4, pillar - 4, b - 1, 3);
  line(ink, c, 4, e - 8, b - 1, 2);
  line(shine, c + 6, 4, e, b - 1);
  poly(shine, 3, b + 1, e, b + 2, w - 15, nose - 3, w - 7, nose + 1, e, b + 4, 3, b + 4);
  line(sky, 18, b + 6, e - 4, b + 6);
  line(lower, e - 9, b + 4, e - 15, bottom - 10);
  line(lower, pillar - 4, b + 3, pillar - 7, bottom - 11);
  rect(ink, pillar + 1, b + 6, 10, 2);
  rect(shine, pillar + 2, b + 5, 8);
  poly(ink, e - 16, b - 2, e - 18, b - 8, e - 10, b - 7, e - 7, b - 4, e - 9, b + 1);
  rect(sky, e - 17, b - 7, 7, 2);
  const x = rear.center.x,
    u = front.center.x;
  rect(ink, 5, bottom - 2, w - 7, 3);
  if (skirt) {
    poly(dark, x, bottom - 5, u, bottom - 10, u, bottom, x, bottom);
    line(sky, x, bottom - 3, u, bottom - 5);
    rect(ink, w - 25, bottom - 1, 28, 3);
    if (skirt === 2) {
      rect("#ff3962", x, bottom, u - x, 2);
      rect("#ff3962", w - 18, bottom + 1, 21);
    }
  }
  const stripe = look.stripe ?? (palette === 0 ? 1 : 0);
  if (stripe === 1) {
    poly("#ab1646", 2, b + 5, 72, b + 6, u - 17, bottom - 12, 63, b + 17, 4, b + 12);
    poly("#ff2050", 3, b + 2, 39, b + 3, u - 38, bottom - 16, 78, b + 14, 3, b + 8);
    poly(white, 28, b + 4, 62, b + 5, u - 20, bottom - 16, 89, b + 12);
    line("#ff8b84", 3, b + 4, 65, b + 6);
    for (let i = 0; i < 4; i++) rect(white, 48 + i * 3, b + 5 + i * 2, 11 - i);
  } else if (stripe === 2) {
    rect(ink, 3, bottom - 18, w - 8, 6);
    rect(shine, 3, bottom - 11, w - 8);
    for (let i = 0; i < 3; i++) line("#ffd744", u - 32 + i * 5, bottom - 20, u - 37 + i * 5, bottom - 11, 3);
  }
  if (classic) rect(silver, 1, bottom - 8, w - 1, 2);
  if (truck) rect(ink, 1, bottom - 5, w, 4);
  // Air intakes and lamps.
  for (let i = 0; i < 3; i++) line(dark, u - 22 + i * 4, b + 7, u - 20 + i * 4, b + 10, 2);
  poly(ink, w - 17, bottom - 13, w - 2, bottom - 15, w - 3, bottom - 4, w - 7, bottom - 4);
  line(metal, w - 12, bottom - 11, w - 4, bottom - 12);
  poly(ink, w - 24, nose, w - 10, nose, w - 2, nose + 4, w - 3, nose + 9, w - 18, nose + 7);
  line(silver, w - 21, nose + 1, w - 7, nose + 3, 2);
  rect(white, w - 15, nose + 3, 11, 3);
  rect("#ffb24c", w - 19, nose + 3, 3, 2);
  rect(ink, 0, b + 2, 19, 7);
  rect("#e10c48", 0, b + 3, 17, 5);
  rect("#ffb5af", 0, b + 4, 15, 2);
  rect(ink, 0, bottom - 11, 14, 6);
  rect(lower, 1, bottom - 10, 9);
  const wing = look.wing ?? (truck || classic ? 0 : 1);
  if (wing) {
    const y = wing === 2 ? b - 8 : Math.max(-4, b - 18);
    line(ink, 12, b - 1, 3, y, 3);
    line(dark, 14, b - 1, 6, y, 2);
    poly(ink, -4, y - 1, 20, y - 1, 18, y + 4, 1, y + 6);
    rect(dark, -2, y, 19, 3);
    rect(sky, -3, y, 20);
  }
  if (m.assetId.endsWith("drag")) {
    line(metal, -26, h - 4, 6, bottom - 6, 2);
    line(silver, -26, h - 5, 6, bottom - 11);
    oval(ink, -26, h - 3, 3);
  }
  rect(ink, -3, bottom - 5, 11, 4);
  rect(look.pipe ? "#9d87ff" : silver, -3, bottom - 5, 9, 2);
  rect(metal, -3, bottom - 3, 6);
  for (const axle of [front, rear]) {
    const {
      center: { x, y },
      radius: r,
    } = axle;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - r - 5, y - r - 6, 2 * r + 10, r + 7);
    ctx.clip();
    oval(dark, x, y, r + 4);
    oval(sky, x, y, r + 3);
    oval(ink, x, y, r + 2);
    line(shine, x - 8, y - r - 2, x + 7, y - r - 2);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    oval(ink, x, y, r + 1);
    ctx.restore();
  }
  if (look.damage)
    for (let i = 0; i < 5; i++) line(metal, w - 18 + i * 2, bottom - 7, w - 12 + i * 2, bottom - 14);
  return ctx.canvas;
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

export function showcase(m: Manifest, look: Look, driver: boolean) {
  look = resolveLook(m, look);
  const { width: w, height: h } = m,
    ctx = surface(w + 90, h + 78);
  const { rect, oval, line, glow } = brush(ctx);
  const baseline = h + 36;
  ctx.translate(40, baseline);
  oval("#06081990", w / 2, 0, w * 0.57, 6);
  oval("#030512", w / 2, 0, w * 0.51, 3);
  const offset = bodyOffset(m, look);
  if (m.pickup) for (const a of [m.front, m.rear]) oval("#101620", a.center.x, -a.radius + offset, a.radius);
  ctx.drawImage(body(m, look), -32, -h - 12 + offset);
  for (const name of ["front", "rear"] as const) {
    const a = wheelPlacement(m,name);
    ctx.drawImage(axleWheel(m, name, look.rims?.[name] ? 0 : 1, look), a.x, a.y, a.width, a.height);
  }
  const lamp = m.attachments.taillight;
  glow(m.pickup ? lamp.x : 1, lamp.y - h + offset, 32, "#ff0954aa", 17);
  glow(-4, lamp.y - h + offset, 37, "#ff2941ef", 4);
  glow(m.pickup ? m.attachments.headlight.x : w - 7, m.attachments.headlight.y - h + offset, 27, "#9bffffad", 8);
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
  const rand = random(913);
  for (let i = 2; i <= 38; i++) {
    ctx.globalAlpha = 0.35 * (1 - i / 39);
    ctx.drawImage(ctx.canvas, 0, baseline - i, w + 90, 1, -40 + rand(i * 0.3) - i * 0.15, i, w + 90, 1);
  }
  return ctx.canvas;
}

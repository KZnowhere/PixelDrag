import { arch, fenderSkin, hoodPanel, sidePanels, tailPanel } from "./body/panels";
import { resolveBody } from "../../domain/body/fitment";
import { painter } from "./body/paint";
import { frontStructure, noseTrim, rearStructure } from "./body/bumpers";
import type { Look } from "./car";
import type { Manifest } from "./manifest";
import { brush, surface, type Density } from "./pixels";

type Brush = ReturnType<typeof brush>;
const ink = "#080e1b", iron = "#2a3448", steel = "#55647c";
const alloy = "#899bb1", chrome = "#d6e6ef", white = "#f5ffff", red = "#f43f3b";

// Paintable clusters use a single indexed ramp, from roof glint to panel seam.
// 0 keeps the preset. Offset RGB by one so pure black is selectable.
function customRamp(value: number) {
  const rgb = value - 1;
  return [.86, .50, 0, -.22, -.47, -.69].map(level => {
    const channels = [16, 8, 0].map(shift => {
      const v = (rgb >> shift) & 255;
      const tone = v * (1 - Math.abs(level)) + (level > 0 ? 255 : 0) * Math.abs(level);
      return Math.round(10 + tone * .96).toString(16).padStart(2, "0");
    });
    return "#" + channels.join("");
  });
}

function paintMask(colors: string[], finish = 0) {
  const [glint, light, enamel, mid, low, deep] = colors;
  const mix = (a: string, b: string) => {
    const rgb = [1, 3, 5].map(i => Math.round((parseInt(a.slice(i,i+2),16) + parseInt(b.slice(i,i+2),16)) / 2));
    return "rgb(" + rgb.join(",") + ")";
  };
  const matte = finish === 1;
  return {
    hi: matte ? light : glint, lit: matte ? mix(light, enamel) : light,
    bright: mix(light, enamel), base: enamel, satin: mix(enamel, mid), mid,
    shade: mix(mid, low), low: matte ? mix(mid, low) : low, deep, seam: mix(deep, ink),
  };
}
export type Paint = ReturnType<typeof paintMask>;

function shell({ poly, rect, line }: Brush, c: Paint, handle: boolean) {
  // Frame rails, rear spring and load box. Leave daylight under the tail.
  rect(ink, 24, 59, 201, 10);
  rect(iron, 77, 68, 27, 2);
  line(steel, 76, 70, 89, 68);
  rect(ink, 81, 69, 3, 3);
  rect(ink, 90, 68, 3, 3);
  rect(ink, 152, 68, 48, 3);
  poly(ink, 4,22, 94,22, 97,26, 97,67, 35,67, 7,62, 3,57);
  poly(c.base, 5,24, 94,24, 95,65, 37,65, 6,60, 4,55);
  rect(ink, 5,21, 89,3);
  rect(steel, 7,21, 85);
  rect(iron, 8,22, 85);
  rect(c.hi, 6,24, 87,2);
  rect(c.lit, 7,26, 86,2);
  poly(c.bright, 6,28, 94,28, 94,32, 55,30, 9,30);
  poly(c.satin, 7,32, 45,37, 93,34, 94,61, 8,57);
  poly(c.mid, 7,40, 42,44, 93,38, 94,60, 7,56);
  poly(c.shade, 6,51, 42,54, 94,52, 94,62, 8,59);
  poly(c.low, 6,54, 28,57, 94,58, 95,66, 37,66, 7,60);
  line(c.lit, 12,56, 38,59);
  line(c.satin, 12,57, 38,60);
  line(c.satin, 73,61, 94,62);
  rect(c.bright, 79,63, 16,2);
  rect(c.shade, 79,65, 16);
  rect(c.deep, 93,25, 2,35);
  rect(ink, 95,23, 2,44);

  // Sculpted cab, rounded rain channel and long rising shoulder.
  poly(ink, 96,25, 98,6, 100,2, 105,0, 139,0, 153,1, 161,3, 168,7,
    190,22, 213,25, 235,29, 246,34, 249,40, 249,61, 240,66, 98,68, 96,58);
  poly(c.base, 97,25, 99,7, 102,3, 106,1, 139,1, 154,2, 162,5,
    168,9, 189,23, 233,30, 246,37, 247,59, 239,64, 99,66);
  line(c.hi, 101,4, 106,2);
  rect(c.hi, 106,1, 32);
  line(c.lit, 138,1, 157,3);
  line(c.lit, 158,4, 166,8);
  line(c.low, 101,4, 98,26);
  line(c.lit, 102,5, 100,24);
  rect(c.lit, 105,3, 39);
  line(c.low, 116,3, 156,4);
  line(c.hi, 112,4, 152,5);
  line(c.hi, 165,8, 186,23,2);
  line(iron, 168,8, 190,23);
  line(steel, 173,10, 190,22);
  line(ink, 186,22, 198,23);
  rect(steel, 192,22, 5);
  rect("#b41c35", 98,4, 2,3);
  rect("#ff7453", 99,4, 2);

  poly(c.lit, 98,19, 143,22, 183,24, 213,29, 193,34, 98,29);
  poly(c.hi, 98,23, 128,25, 178,27, 202,30, 190,32, 99,27);
  poly(c.bright, 99,28, 200,33, 184,37, 98,32);
  poly(c.satin, 99,33, 146,36, 199,39, 189,60, 100,60);
  poly(c.mid, 99,39, 155,41, 193,44, 187,62, 99,63);
  poly(c.shade, 99,45, 144,49, 189,49, 187,64, 99,64);
  poly(c.low, 99,55, 132,59, 170,59, 189,53, 186,64, 99,65);
  // Recessed sill and stamped diagonal below the door.
  poly(c.low, 101,49, 165,53, 174,56, 179,61, 166,59, 120,56);
  poly(c.mid, 102,50, 166,54, 177,60, 120,58);
  poly(c.satin, 105,51, 142,55, 164,55, 175,60, 121,57);
  line(c.bright, 108,52, 122,56);
  line(c.bright, 122,56, 161,57);
  line(c.deep, 99,62, 178,63);
  line(c.base, 100,63, 180,64);
  rect(c.hi, 103,65, 88);
  rect(c.satin, 98,66, 94);
  rect(c.deep, 99,67, 94);
  rect(c.deep, 97,26, 1,35);
  line(c.lit, 98,27, 99,59);
  // Rear access door seam, inset latch and mirror shadow.
  line(c.deep, 125,3, 125,62);
  line(c.bright, 126,24, 126,61);
  line(c.seam, 181,23, 183,34);
  line(c.deep, 183,34, 180,60);
  line(c.deep, 180,60, 177,63);
  line(c.bright, 184,34, 181,59);
  if (handle) {
    rect(c.shade, 130,29, 10,4);
    rect(c.low, 131,30, 8,4);
    rect(c.hi, 129,29, 11);
    rect(ink, 129,30, 12,2);
    rect(steel, 130,30, 8);
    rect(chrome, 131,30, 6);
    rect(c.base, 140,31);
  }
  poly(c.shade, 169,24, 180,25, 172,31, 166,32);
  line(c.low, 168,26, 176,26);
  rect(c.low, 186,31, 5,2);
  rect("#ffb051", 187,31, 3);
  rect(white, 187,31);
}

export function pickupGlass({ poly, line, rect }: Brush, cage: boolean) {
  poly(ink, 103,17, 105,8, 108,5, 124,5, 124,23, 106,20);
  poly("#2c425d", 105,17, 107,8, 110,6, 123,6, 123,21, 108,19);
  poly("#14223a", 106,17, 108,8, 113,7, 122,7, 122,20, 112,19);
  poly("#253551", 108,14, 111,7, 121,7, 115,19, 108,18);
  poly("#485d78", 108,12, 110,8, 116,8, 111,16, 107,16);
  rect(ink, 108,13, 2,2);
  rect(alloy, 108,13);
  line("#708caa", 105,18, 122,21);
  poly(ink, 128,5, 148,5, 158,6, 165,9, 181,21, 181,26, 128,23);
  poly("#314863", 130,7, 148,7, 158,8, 164,11, 178,21, 178,24, 130,22);
  poly("#0d182e", 130,8, 148,8, 159,10, 173,20, 175,24, 131,21);
  poly("#1b2b45", 131,8, 147,8, 156,9, 164,14, 154,22, 131,21);
  // Seat and steering wheel behind two bands of reflected sky.
  poly(ink, 132,21, 134,14, 135,11, 140,11, 140,15, 139,16, 143,22);
  line(steel, 163,22, 166,18,2);
  line(ink, 163,22, 166,18);
  if (cage) {
    line(alloy, 109,8, 121,19,2);
    line(chrome, 120,7, 109,18);
    line(red, 131,8, 139,20,2);
    line(steel, 151,9, 137,20);
  }

  poly("#293f5c", 147,8, 154,9, 146,22, 138,21);
  poly("#3f5976", 147,8, 150,8, 142,21, 139,21);
  line("#445c79", 156,10, 148,22);
  line("#7a9bba", 131,7, 154,8);
  line("#7491af", 155,8, 161,10);
  line(steel, 130,22, 164,24);
  line(chrome, 127,23, 165,25);
  rect(ink, 123,5, 3,18);
  rect(iron, 124,6, 1,16);
  // Mirror housing on a short triangular bracket.
  poly(ink, 166,25, 170,20, 178,21, 180,25);
  poly(ink, 168,18, 170,16, 176,17, 178,19, 178,24, 169,24);
  rect(iron, 169,18, 8,4);
  rect(steel, 169,17, 6,2);
  rect(chrome, 170,17, 4);
  rect("#8bb3c6", 175,21, 3);
  rect(white, 176,21, 2);
}

function fender(ctx: CanvasRenderingContext2D, x: number, y: number, c: Paint, wide: boolean) {
  ctx.save();
  ctx.translate(x, y);
  const { oval, rect, line } = brush(ctx);
  ctx.beginPath();
  ctx.rect(-28,-29,57,31);
  ctx.clip();
  oval(c.shade, 0, -1, 26, 25);
  oval(c.satin, 0, -1, 25, 24);
  oval(c.bright, 0,-1, 24,24);
  oval(c.lit, 0,0, 24,23);
  oval(c.base, 0,1, 24,23);
  oval(c.satin, 0,1, 24,22);
  oval(c.mid, 0,1, 23,22);
  oval(c.low, 0,1, 22,22);
  oval(c.deep, 0,0, 21,20);
  line(c.hi, -7,-24, 6,-24);
  line(c.hi, 7,-23, 12,-21);
  if (wide) {
    oval(ink, 0,0, 25,24);
    oval(steel, 0,0, 24,23);
    oval(iron, 0,1, 24,23);
    for (const i of [-1,1]) {
      rect(chrome,i*23,-5);
      rect(alloy,i*18,-15);
      rect(chrome,i*8,-21);
    }
  }
  oval(ink, 0,0, 20,20);
  oval("#111723", 1,1, 19,19);
  ctx.globalCompositeOperation = "destination-out";
  oval(ink, 0,0, 16);
  ctx.restore();
}

function hood({ poly, line, rect }: Brush, c: Paint, carbon: boolean) {
  poly(c.bright, 189,24, 210,26, 230,29, 245,34, 243,39, 220,36, 196,34);
  poly(c.lit, 197,28, 225,31, 238,35, 229,36, 211,33, 194,31);
  poly(c.hi, 181,26, 196,27, 203,30, 227,34, 198,31, 184,30);
  line(c.low, 194,24, 202,29);
  line(c.deep, 202,29, 231,33);
  line(c.hi, 203,30, 230,34);
  if (carbon) {
    poly(ink, 192,23, 214,25, 237,29, 246,34, 237,35, 201,29);
    line(steel, 196,24, 222,27);
    line(iron, 201,26, 236,31,2);
    for (let i=0; i<15; i++) rect(steel, 203+i*2, 27+Math.floor(i/3));
  }
}

function factoryRear({ line, poly, rect }: Brush) {
  // Recessed tail step, separate front valance and lower ducts.
  poly(ink, 0,52, 9,52, 16,58, 35,62, 36,68, 7,64, 0,62);
  poly(iron, 1,53, 8,53, 15,59, 33,63, 34,66, 7,62, 1,61);
  line(steel, 1,53, 7,53);
  line(steel, 8,54, 14,59);
  rect(ink, 1,57, 8,2);
  rect("#bd2136", 2,57, 5);
  rect(red, 2,57, 3);
  line(steel, 2,61, 25,65);
}
function factoryFront({ line, poly, rect }: Brush) {
  poly(ink, 225,47, 237,39, 247,38, 250,43, 250,51, 248,55, 250,58,
    250,64, 244,66, 228,67);
  poly(iron, 226,47, 239,40, 244,42, 249,46, 248,52, 245,55,
    249,59, 248,62, 231,65);
  line(steel, 231,44, 248,48);
  line(ink, 247,43, 249,45);
  rect(ink, 246,46, 4,2);
  poly(ink, 236,48, 248,50, 245,57, 239,57);
  line(steel, 239,57, 245,57);
  line(alloy, 237,49, 246,51);
  rect("#577689", 240,53, 4,2);
  rect(chrome, 241,53, 2);
  line(ink, 230,62, 248,60,2);
  line(steel, 230,61, 247,59);

}

function lamps({ poly, line, rect }: Brush) {
  // Vertical twin chevrons, smoked divider and amber corner.
  poly(ink, 3,25, 13,25, 11,32, 9,35, 11,38, 8,48, 3,48);
  poly("#6b132c", 4,26, 12,26, 9,34, 4,34);
  poly("#941d33", 4,38, 10,38, 7,47, 4,47);
  for (const y of [27,39]) {
    rect(red,4,y,2,7);
    rect("#ff9175",4,y,1,5);
    rect("#ff6555",5,y,y===27?6:4);
    rect("#ffdbb8",5,y,2);
  }
  rect(chrome,4,35,5);
  rect(steel,4,36,5);
  poly(ink, 227,33, 238,33, 246,35, 249,40, 246,44, 236,43);
  poly("#37475f", 230,34, 239,34, 246,36, 247,41, 237,42);
  line(chrome,231,34,238,34);
  line(white,239,35,245,36);
  rect("#ffb34e",233,36,3,2);
  rect("#8bc6df",237,37,9,3);
  rect(ink,241,37,2,3);
  rect(white,238,37,2,2);
  rect(white,244,37,2,2);
  line("#94f4ff",235,38,238,41);
  rect(white,238,41,8);
}

function livery({ rect, line, poly }: Brush, look: Look, c: Paint) {
  if (look.finish === 2) {
    // Hard reflections and sparse flake highlights on the upper shoulder.
    line(c.hi, 12,25, 88,25);
    line(c.hi, 102,27, 176,30);
    for (let i = 0; i < 16; i++) {
      const x = 13 + (i * 41) % 163;
      if (x < 91 || x > 99) rect(i % 3 ? c.bright : c.hi, x, 29 + (i * i * 7) % 9);
    }
    line(c.lit, 108,54, 130,58);
    line(c.lit, 131,58, 165,59);
  }
  if (look.stripe === 1) {
    poly("#8a1c45", 10,30, 67,33, 119,46, 175,54, 111,51, 62,39, 10,38);
    poly("#fc324a", 11,29, 73,33, 119,46, 171,53, 105,48, 62,37, 10,36);
    poly(white, 21,28, 73,31, 141,48, 93,39, 57,33, 24,30);
    poly("#172139", 70,31, 86,31, 147,48, 123,43);
    line(white, 87,44, 164,54);
    for (let i=0; i<3; i++) line(white, 104+i*5,41+i, 109+i*5,36+i,2);
    rect(ink,95,31,2,17);
  } else if (look.stripe === 2) {
    rect(ink, 10,34, 177,7);
    rect("#ffb135", 10,35, 172,2);
    rect(white, 12,38, 171);
    for (let i=0; i<5; i++) line(ink, 89+i*6,40, 94+i*6,34,2);
    rect(ink,142,36,18,17);
    rect(white,143,37,16,15);
    // Number 30, using a native 3 by 5 glyph grid.
    const plate = ["1110111","0010101","1110101","0010101","1110111"];
    plate.forEach((row,y) => [...row].forEach((n,x) => {
      if (n === "1") rect(ink,144+2*x,40+2*y,2,2);
    }));
  }
}

function bedEquipment(ctx: CanvasRenderingContext2D, m: Manifest, look: Look, c: Paint) {
  const { rect, line, poly, oval } = brush(ctx);
  const { bed, spoiler, parachute, wheelieBar } = m.attachments;
  if (look.cover && bed) {
    rect(ink, 5,bed.y-2,bed.x-5,4);
    rect(steel, 6,bed.y-2,bed.x-7);
    rect(iron, 7,bed.y-1,bed.x-9);
    for (let x=9; x<90; x+=7) rect(alloy,x,bed.y-2);
    rect(steel, 45, bed.y, 7);
  }
  if (look.wing) {
    ctx.save();
    ctx.translate(spoiler.x,spoiler.y);
    if (look.wing === 1) {
      line(ink, 3,0, -4,-13,3);
      line(steel, 4,0, -2,-11);
      line(ink, 5,-1, 9,-12,2);
      poly(ink, -17,-15, 11,-15, 13,-12, 6,-10, -15,-9);
      rect(c.mid,-15,-14,25,2);
      rect(c.hi,-14,-14,22);
      rect(red,-14,-12,10);
      rect(steel,-13,-10,4);
    } else {
      poly(ink, -10,-6, -3,-5, 8,-1, 5,1, -9,1);
      line(c.hi,-9,-5,5,-1);
      line(c.mid,-8,-4,-3,-2,2);
    }
    ctx.restore();
  }
  if (look.chute && parachute) {
    ctx.save();
    ctx.translate(parachute.x,parachute.y);
    line(ink,1,6,-9,-2,3);
    rect(ink,-17,-9,14,14);
    rect(iron,-16,-8,12,12);
    rect(steel,-15,-8,10);
    line(ink,-14,-8,-6,3,2);
    line(ink,-6,-8,-14,3,2);
    rect("#ffad40",-11,-4,3,3);
    line(red,-16,-2,-21,4);
    line(red,-21,4,-19,8);
    ctx.restore();
  }
  if (look.bar) {
    ctx.save();
    ctx.translate(wheelieBar.x,wheelieBar.y);
    line(ink,-32,14,1,-2,3);
    line(ink,-32,14,16,5,3);
    line(alloy,-32,14,1,-2);
    line(chrome,-32,14,16,5);
    line(steel,-18,8,-5,9);
    oval(ink,-32,14,3);
    oval(steel,-32,14,1);
    ctx.restore();
  }
}

function sillAndPipe({ rect, poly, line }: Brush, m: Manifest, look: Look, c: Paint) {
  if (look.kit) {
    poly(ink, 81,63, 178,63, 185,60, 185,69, 79,69);
    poly(c.mid, 82,63, 177,63, 184,61, 182,67, 80,67);
    line(c.lit,82,63,179,63);
    rect(look.kit === 2 ? red : c.lit, 81,67,103);
    rect(c.low,86,65,86);
  }
  const side = m.attachments.sideExit;
  if (look.pipe === 2 && side) {
    rect(ink,side.x-5,side.y-3,14,7);
    for (const x of [side.x-4,side.x+2]) {
      rect(alloy,x,side.y-2,5,5);
      rect(white,x,side.y-2,4);
      rect(ink,x+1,side.y-1,3,3);
    }
  } else {
    const { x, y } = m.attachments.exhaust;
    rect(ink,x,y,16,4);
    rect(look.pipe ? "#8f79e3" : steel,x+1,y,13,2);
    rect(look.pipe ? "#6be9ff" : alloy,x+1,y,8);
    rect(iron,x+2,y+2,6);
  }
}

export function pickupBody(m: Manifest, look: Look, colors: string[], density: Density = 1) {
  const ctx = surface(m.width + 48, m.height + 16, density);
  ctx.translate(32, 12);
  const pen = brush(ctx), paint = paintMask(look.custom ? customRamp(look.custom) : colors, look.finish);
  const b = resolveBody(look).visible, layer = painter(ctx, paint, b, density);
  const handle = b.doors === "stock" && b.handles === "stock";
  shell(pen, paint, handle);
  pickupGlass(pen, !!look.cage);
  hood(pen, paint, false);
  if (density>1) { coachwork(ctx,paint,look); cabDetails(pen, paint, handle); }
  fenderSkin(layer);
  tailPanel(layer);
  hoodPanel(layer);
  sidePanels(layer);
  livery(pen, look, paint);
  if (b.rearBumper === "stock") factoryRear(pen); else rearStructure(layer);
  if (b.frontBumper === "stock") factoryFront(pen); else frontStructure(layer);
  sillAndPipe(pen, m, look, paint);
  for (const { center } of [m.rear, m.front]) {
    const skin = center === m.rear.center ? b.quarter : b.frontFender;
    if (skin !== "stock" && skin !== "vented") arch(layer, center.x, center.y);
    else if (density>1) rolledArch(ctx,center.x,center.y,paint);
    else fender(ctx, center.x, center.y, paint, false);
  }
  lamps(pen);
  if (density>1) optics(pen,b.frontBumper === "stock");
  noseTrim(layer);
  bedEquipment(ctx, m, look, paint);
  if (density>1) hardware(pen,{...look,kit:0,hood:0,flares:0},m,paint);
  return ctx.canvas;
}

// Extra stamping, glass seals and cabin hardware sampled on the HD grid.
// Paint and livery stay separate so stripes wrap over the recesses.
function cabDetails({line,rect,oval,poly}:Brush,c:Paint, handle: boolean) {
  const fine = 1/3;
  line(c.seam, 5,24.7,93,25.4,0.5);
  line(c.hi, 12,25.4,92,26.1,0.5);
  line(c.bright,14,29,91,32,0.5);
  line(c.mid,16,50,90,53,0.5);
  poly(c.shade,12,46,16,48,89,49,93,48,93,51,15,49);
  line(c.satin, 12,46,15,48,0.5);
  // Flush filler door and hinge.
  rect(c.deep,80,34,9,8);
  rect(c.satin,80.5,34.5,8,7);
  rect(c.base,80.5,34.5,8,2);
  line(c.lit,80.5,42,88.5,42,0.5);
  rect(c.low,87,37,1,2);
  for(const x of [16,87]){
    rect(ink,x,21.4,5,1.6);rect(alloy,x+1,21.4,3,0.5);
  }
  // Curved roof gutter and black rubber seal.
  line(c.seam,106,3,150,3.6,0.5);
  line(c.lit,150,3.8,160,5,0.5);
  line(chrome,104,7,102.5,18,0.5);
  line(steel,108,5.6,121,5.6,fine);
  line(chrome,106,20.4,123,23.2,0.5);
  line(ink,129,22.8,164,24.6,0.5);
  line("#7898b9",131,7.7,155,8.7,fine);
  line("#8cabcf",157,9,162,11,fine);
  line("#51759d",159,10,151,22,0.5);
  line("#3a5478",119,7,112,18,fine);
  line("#344864",135,11,139,11,0.6);
  line("#283d58",139.5,11.4,139.5,15,0.5);
  line(ink,157,22,165,21,0.5);
  line(iron,125.5,5,125.5,62,0.5);
  // Mirror cap, repeater lens, handle with a lock barrel.
  poly(iron,168.6,18,170,16.6,175,17,177.6,18.7,177.6,21,169,21);
  line(alloy,169.5,17.3,174,17.6,0.6);
  line(steel,174,17.6,176.5,18.6,0.5);
  line("#91c5e3",170,20,177,20.4,0.5);
  rect("#ffc067",176,20.4,1.6,0.5);
  if (handle) {
    oval(c.deep,135,31,4.8,2);
    oval(c.mid,135,31.7,4,1.2);
    line(ink,129,30.6,140,30.8,1.5);
    line(alloy,129.3,30,139.8,30.3,1);
    line(white,131,30,138,30.3,0.5);
    rect(ink,130,30.5,0.7,0.7);
    line(c.bright,128,33.4,141,34,0.5);
  }
  line(c.lit,100,29,121,30,0.5);
  line(c.lit,145,31,166,32,0.5);
  line(c.shade,104,49,165,52.3,0.5);
  line(c.base,109,52,122,55.3,0.5);
  line(c.satin,128,58,176,60.4,0.5);
  line(c.deep,101,61.6,177,62.5,0.5);
  line(c.hi,104,63,178,64,0.5);
}
function optics({oval,rect,line,poly}:Brush, fog: boolean){
  for(const y of [27,39]){
    for(let i=0;i<4;i++) {
      const width=(y===27?5.3:3.5)-i*0.6;
      rect("#cc2137",5.7,y+1.1+i*1.3,width,0.9);
      rect("#ff846d",5.7,y+1.1+i*1.3,width,0.4);
    }
    line("#ffdfa3",4.4,y,4.4,y+5.8,0.5);
  }
  for(let x=5;x<=8;x++)rect(white,x,35,0.5,1);
  poly("#102137",233,35,239,35,245.5,36,247,40.7,237,40.7);
  for(const x of [238.5,243.5]){
    oval(steel,x,38.4,2.2,2.1);oval(ink,x,38.4,1.8,1.8);
    oval("#b9eaff",x,38.4,1.3,1.3);oval(white,x-0.3,38,0.8,0.8);
    line("#669abe",x-1,39,x+1,39,0.5);
  }
  line(white,232,34.6,237.7,41,0.7);
  line(white,237.7,41,245.7,41,0.7);
  rect("#ffad50",233.8,35.5,1.8,1.3);
  if(!fog) return;
  for(let y=51;y<57;y+=1.4)line(iron,238+y-51, y,245.6,y,0.5);
  oval(steel,242,54,1.8,1.5);oval(chrome,242,53.6,1,0.8);
  line("#647089",246,44,249,45,0.5);
}

// Curves in the package's 48-unit/metre coordinate system. Draw on the master
// grid before the pinstripes, equipment and replaceable fenders.
function coachwork(ctx:CanvasRenderingContext2D, c:Paint, look:Look) {
  ctx.save();
  const ramp=(y:number,h:number,...colors:string[])=>{
    const g=ctx.createLinearGradient(0,y,-h*.05,y+h);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  };
  const fill=(d:string,paint:string|CanvasGradient)=>{
    ctx.fillStyle=paint;ctx.fill(new Path2D(d));
  };
  const seam=(d:string,paint:string,w=.45)=>{
    ctx.strokeStyle=paint;ctx.lineWidth=w;ctx.stroke(new Path2D(d));
  };
  ctx.lineCap="round";ctx.lineJoin="round";
  // Crown and A-pillar. Trim the old stair steps with an authored contour.
  ctx.clearRect(96,-1,96,22);
  const roof="M96 26 L98 7 Q98.7 .4 105 .15 C123 -.15 147 .25 156 1.45 C166 2.9 174 11 190 22.4 L196 24 L193 32 L96 29 Z";
  fill(roof,ramp(-4,26,c.hi,c.base,c.mid,c.lit,c.hi));
  seam(roof,ink,.85);
  seam("M99 6 Q100 1.2 106 1.15 C136 .9 154 1.4 161 3.9 Q169 7 186 21",c.hi,.8);
  seam("M162 5 Q174 12 188 22.5",iron,1.2);
  // Double skin of load box, rocker recess and folded door edges.
  const enamel=(y:number)=>ramp(y,39,c.hi,c.bright,c.base,c.satin,c.satin,c.mid,c.shade,c.low,c.deep);
  fill("M5 24.4 L93.8 24.9 L94.6 65.7 H38 L7 60 L5 55Z",enamel(24));
  fill("M97.4 23.4 Q148 26.5 188 28 Q211 29 229 33 L234 51 L190 64 L100 65 Q97.5 63 97.4 54Z",enamel(19));
  fill("M98 24.1 Q172 27.7 211 30.5 Q178 31 164 30 L98 27.4Z",c.lit);
  fill("M101 49 Q135 51 163 52 Q171 52 178 60 Q164 57 131 57 Q112 56 101 49",ramp(44,8,c.mid,c.low,c.base,c.satin));
  seam("M102 49 Q149 52 164 52.3 Q171 53 178 60",c.shade,.6);
  seam("M97.2 24.5 L98 60 Q98 62 101 62 L176 62.8 Q181 63 181.5 55 L183 31 Q183 24 177 19",c.seam,.55);
  seam("M125 4.5 L125.8 62 M96.2 26 L97 66",c.seam,.6);
  seam("M98 28 L99 60 M126.2 26.4 L126.5 61.3",c.bright);
  // Quarter light, recessed glass, seats and the steering column.
  const panes=new Path2D("M104 16 Q105 5 109 5.3 L123 5.6 L123.4 22 Q104 20 104 16Z M129 5.7 C152 5.4 159 6 166 11 L181 22 V25 L129 22Z");
  ctx.fillStyle=ramp(-1,19,"#0b1222","#263750","#405675","#172844");ctx.fill(panes);
  ctx.strokeStyle=ink;ctx.lineWidth=1.35;ctx.stroke(panes);
  ctx.save();ctx.clip(panes);
  fill("M130 24 L132 16 L135 15 Q133 10 136 10 H140 Q142 10 141 15 L140 16 L146 25 M158 24 Q166 20 178 21 V27",ink);
  seam("M134 16 L138 16 L142 24 M163 23 L166 18",steel,.85);
  seam("M109 14 H110",ink,1.65);
  if(look.cage)seam("M106 7 L122 21 M121 6 L108 20 M132 7 L140 22 M151 8 L137 21",alloy,1.4);
  fill("M113 5 H120 L112 20 H103Z M151 6 H170 L153 23 H138 Z","#a8d6ff30");
  seam("M153 4 L139 24 M156 4 L142 24 M119 5 L111 20","#d0eeff77",.5);
  ctx.restore();
  // Power mirror and hood edge. Leave the carbon insert exposed.
  fill("M168 24 L168.2 19 Q168 16 171 16 L176 17 Q179 18 178 22 L176 24 L172 28 L166 28Z",ink);
  if(!look.hood) {
    fill("M190 23 Q225 26 239 31 L246 34.5 L228 32 L203 28Z",ramp(12,11,c.hi,c.satin,c.base,c.shade));
    seam("M191 23.2 Q224 26.5 238 31",c.hi,.6);
    seam("M191 24 Q196 28 204 28 Q230 31 241 34",c.seam);
  }
  seam("M75 70 Q86 72 99 68 M150 68 Q163 70 185 69",iron,1.1);
  seam("M78 68.6 L90 68.7 M154 68 L181 68.3",alloy,.35);
  ctx.restore();
}

function rolledArch(ctx:CanvasRenderingContext2D,x:number,y:number,c:Paint){
  ctx.save();ctx.translate(x,y);
  ctx.beginPath();ctx.rect(-27,-28,54,30);ctx.clip();
  const g=ctx.createLinearGradient(-12,-25,-8,3);
  [c.shade,c.lit,c.bright,c.satin,c.mid,c.shade,c.low].forEach((v,i)=>g.addColorStop(i/6,v));
  ctx.fillStyle=g;
  ctx.beginPath();ctx.ellipse(0,0,25.6,24.8,0,Math.PI,2*Math.PI);ctx.lineTo(25.6,2);ctx.lineTo(-25.6,2);ctx.fill();
  ctx.lineWidth=.65;ctx.strokeStyle=c.shade;ctx.stroke();
  ctx.beginPath();ctx.ellipse(0,0,24,23.6,0,3.65,5.75);ctx.strokeStyle=c.hi;ctx.stroke();
  ctx.beginPath();ctx.arc(0,0,20.6,0,2*Math.PI);ctx.fillStyle=ink;ctx.fill();
  ctx.lineWidth=1.1;ctx.strokeStyle=c.deep;ctx.stroke();
  ctx.globalCompositeOperation="destination-out";
  ctx.beginPath();ctx.arc(0,0,16.2,0,Math.PI*2);ctx.fill();
  ctx.restore();
}
function hardware({rect,oval,line,poly}:Brush,look:Look,m:Manifest,c:Paint){
  if(look.hood) {
    for(let i=0;i<34;i++) {
      const y=25.7+i*.146;
      line(i%2?steel:iron,202+i,y,201+i,y+1.5,.5);
      line(i%2?iron:steel,203+i,y+1.6,202+i,y+2.7,.5);
    }
  }
  if(look.cover)for(let x=9;x<90;x+=3.5)line(alloy,x,19,x-.7,20.6,.5);
  if(look.kit) {
    rect(ink,98,64.5,78,1.6);
    line(c.shade,98,65.5,168,65.5,.5);
    for(let x=99;x<177;x+=9)rect(chrome,x,65,.6,.5);
    poly(ink,234,62,248,60,246,62,238,64);
    line(steel,237,63.6,246,62,.5);
    for(const x of [232,240,248])rect(alloy,x,66.5,.7,.6);
    for(let i=0;i<5;i++)line(iron,15+i*3,62+i*.42,16+i*3,64+i*.42,.7);
  }
  if(look.pipe===2)for(const x of [85,91]){
    oval(steel,x,66.5,2.6,2.7);oval(chrome,x,66.3,2.2);
    oval(ink,x,66.7,1.8);line("#91cfff",x-1,67.7,x+1,67.7,.5);
  }
  if(look.wing===1){
    line(iron,-1,10,20,9,.5);
    for(const x of [0,7,18])rect(chrome,x,9,.6,.6);
    line(alloy,11,12,16,20,.5);
  }
  if(look.chute)for(const x of [-12,-3]){
    line(alloy,x,40,x,50,.5);
    rect(chrome,x,44,1,1);
  }
  if(look.bar) {
    oval(alloy,-25,75,1.6);oval(ink,-25,75,1);
    for(const x of [-15,-9,-3])rect(chrome,x,70-(x+15)/5,1,1);
  }
  if(look.flares)for(const {center} of [m.front,m.rear]){
    for(let j=0;j<72;j++){
      const a=(j+1)*Math.PI/73;
      rect(j<40?steel:alloy,center.x-24*Math.cos(a),center.y-23*Math.sin(a),1,.5);
      if(j%9===4){
        const x=center.x-22.8*Math.cos(a), y=center.y-22*Math.sin(a);
        oval(ink,x,y,1);rect(chrome,x-.4,y-.6,.8,.8);
      }
    }
  }
}

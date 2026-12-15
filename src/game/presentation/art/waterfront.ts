import { brush, random, surface } from "./pixels";

export function waterfront(w: number, h: number, density:1|2=2) {
  const ctx = surface(w, h, density),
    { rect, line, glow, gradient, poly } = brush(ctx),
    rng = random(1998);
  const water = Math.round(h * 0.478),
    rail = Math.round(h * 0.58);
  const dark = "#060f29",
    sunX = Math.round(w * 0.716),
    sunY = Math.round(h * 0.258),
    sunR = Math.round(Math.min(w * 0.107, h * 0.103));
  gradient(0, water, "#040c26", "#0b1d49", "#1b4289", "#3576bc", "#48c7da");
  glow(sunX, sunY, sunR * 3.2, "#20ceffb9");
  glow(0.22 * w, water, 100, "#c069ffae", 70);
  for (let i = 0; i < w * 0.86; i++) {
    const x = rng(w),
      y = rng(water);
    const tone = ["#ffeee5", "#7395d6", "#6485ad", "#cce4ff"][Math.floor(rng(4))];
    rect(tone, x, y);
    if (rng() < 0.035) {
      line(tone, x - 1, y, x + 1, y);
      line(tone, x, y - 1, x, y + 1);
      glow(x, y, 5, "#99ebff66");
    }
  }
  // Moon with cut bands, rising over the harbor.
  glow(sunX, sunY, sunR * 1.7, "#70eeff99");
  for (let i = -sunR; i <= sunR; i++) {
    const dy = i / sunR;
    if ((dy > 0.2 && dy < 0.28) || (dy > 0.51 && dy < 0.62) || (dy > 0.76 && dy < 0.88)) continue;
    const dx = Math.round(Math.sqrt(sunR * sunR - i * i));
    rect(
      dy < -0.27 ? "#faffff" : dy < 0 ? "#d9ffff" : dy < 0.51 ? "#adfff9" : "#68e4fa",
      sunX - dx,
      sunY + i,
      2 * dx + 1,
    );
  }
  // Stepped cloud banks with luminous lower edges.
  for (let i = 0; i < w / 11; i++) {
    const x = rng(w),
      y = water * (0.26 + rng(0.7));
    if (Math.abs(x - sunX) < sunR * 1.25 && rng() < 0.8) continue;
    const tint = y > water * 0.68 ? "#788ddd9b" : "#1f347293";
    const n = rng(36) + 5;
    for (let j = 0; j < 7; j++) rect(tint, x - rng(n), y - Math.floor(rng(4)), rng(n * 1.5), 1 + rng(2));
    rect(y > water * 0.7 ? "#f9a6fa7f" : "#5a8af575", x - n * 0.75, y + 1, n * 0.8);
  }
  for (let j = 0; j < 3; j++) {
    const shade = ["#4565ac", "#354987", "#273971"][j];
    let rough = 0;
    for (let x = 0; x < w; x++) {
      rough = rough * 0.93 + rng(2.6) - 1.3;
      const y =
        water -
        (0.04 + 0.1 * Math.abs(Math.cos(x * 0.014 + j)) + 0.035 * Math.sin(x * 0.038 + j) + 0.04 * (2 - j)) *
          water +
        rough;
      rect(shade, x, y, 1, water - y + 1);
    }
  }
  for (let band = 0; band < 3; band++) {
    const depth = band / 2;
    for (let x = -8; x < w;) {
      const width = Math.floor(rng(10) + 5 + 3 * depth);
      const maxH = water * (0.21 + 0.22 * Math.sin((x / w) * 9 + 0.4) ** 2);
      const skyline = 1 - 0.64 * Math.exp(-(((x - sunX) / (w * 0.16)) ** 2));
      const height = Math.round((5 + rng(maxH) + 10) * skyline * (1.12 - depth * 0.25));
      const y = water - height,
        ink = ["#365191", "#172e65", "#0a183c"][band],
        face = ["#4665a7", "#264883", "#122b54"][band];
      const accent = rng() > 0.7 ? "#ff629e" : "#47dfff";
      rect(ink, x, y, width, height);
      rect(face, x, y, width * 0.32, height);
      rect(ink, x + 2, y - 2, width - 4, 3);
      if (rng() > 0.56) {
        rect(ink, x + 3, y - 8, 1, 7);
        rect("#ff6190", x + 3, y - 9);
      }
      if (rng() > 0.75) {
        rect(accent, x, y, width - 1);
        rect(accent, x + width - 1, y, 1, height * 0.8);
        glow(x + width - 1, y, 7, accent + "55");
      }
      for (let row = 3; row < height - 2; row += 3) {
        const lit = rng() > 0.62;
        for (let col = 1; col < width - 2; col += 3) {
          if (rng() > 0.43)
            rect(lit ? (rng() > 0.88 ? "#ffb46f" : accent) : "#4065a2", x + col, y + row, rng() > 0.42 ? 2 : 1);
        }
      }
      x += width + Math.floor(rng(5));
    }
  }
  // Communications tower and illuminated suspension span.
  const tx = Math.round(w * 0.224);
  for (const side of [-1, 1]) {
    line("#132754", tx, water - h * 0.255, tx + side * 8, water, 2);
    line("#ff6497", tx, water - h * 0.25, tx + side * 4, water - h * 0.115);
  }
  for (let i = 0; i < 3; i++) rect(i === 1 ? "#ff94c5" : dark, tx - 4, water - h * 0.205 + i * 2, 9, 2);
  glow(tx, water - h * 0.255, 9, "#ff558ca0");
  rect("#fff8db", tx, water - h * 0.255, 2, 2);
  const bridge = water - 6;
  for(let j=1;j<8;j++){
    const y=water-j*6, dx=(water-y)*-.11+7;
    line("#709cc1",tx-dx,y,tx+dx,y-6,.5);
    line("#5388bb",tx+dx,y,tx-dx,y-6,.5);
    rect("#faa586",tx+dx,y,1,.5);
  }
  for (const x of [0.56 * w, 0.88 * w]) {
    rect("#192752", x - 2, bridge - 24, 4, 31);
    rect("#77b4ed", x - 2, bridge - 25, 1, 28);
    rect("#ff5e8c", x - 1, bridge - 25, 2);
    for (const side of [-1, 1])
      for (let k = 0; k < w * 0.16; k++) {
        const y = bridge - 2 - 19 * (1 - k / (w * 0.16)) ** 2;
        if (k % 5 === 0) rect("#274476", x + side * k, y, 1, bridge - y);
        rect(k % 3 === 0 ? "#ffebbd" : "#94cff2", x + side * k, y);
      }
  }
  rect("#0c1c40", 0, bridge, w, 2);
  for (let x = 0; x < w; x += 4) rect(rng() > 0.15 ? "#ffbd8a" : "#86ecff", x, bridge, 2);
  gradient(water, rail - water + 6, "#1263a1", "#0b3675", "#121e4b");
  for (let x = 0; x < w; x += 3) {
    const tone = Math.abs(x - sunX) < sunR * 0.85 ? "#90feffb8" : rng() > 0.68 ? "#ff72ac9e" : "#1ce6ff99";
    for (let y = water; y < rail; y += 1 + rng(4)) rect(tone, x + rng(5) - 2, y, 1 + rng(4));
  }
  for (let i = 0; i < w * 1.3; i++) rect("#071c4c99", rng(w), water + rng(rail - water), rng(10));
  glow(sunX, water, sunR * 1.5, "#75ffff86", 12);
  // Guard rail and roadway.
  gradient(rail, h - rail, "#1b3960", "#182943", "#101b38", "#0c1228", "#050c1d");
  for (let i = 0; i < w * h * 0.085; i++) {
    const y = rail + rng(h - rail);
    rect(rng() > 0.45 ? "#02071b5e" : "#586b9a30", rng(w), y, 1 + rng(7));
  }
  for (let x = -2; x < w; x += 24) {
    rect("#070f27", x, rail - 9, 4, 12);
    rect("#4b7faf", x, rail - 8, 1, 10);
  }
  rect("#080e27", 0, rail - 7, w, 5);
  rect("#6593cc", 0, rail - 8, w);
  rect("#273c65", 0, rail - 6, w, 2);
  rect("#0a1227", 0, rail - 1, w, 2);
  rect("#a7c8f1", 0, rail + 2, w);
  for (let x = 4; x < w; x += 24) rect("#ffc894", x, rail - 6, 3, 1);
  for (let x = -20; x < w; x += 88) {
    rect("#7688ac", x, rail + 9, 47, 1);
    rect("#3f5274", x, rail + 10, 47);
  }
  // High mast lamps. Their pools are reflected in the asphalt.
  const poles = w < h ? [0.05, 0.95] : [0.055, 0.272, 0.802, 0.973];
  for (const pos of poles) {
    const x = Math.round(pos * w),
      side = pos > 0.5 ? -1 : 1,
      y = Math.round(h * (pos < 0.1 || pos > 0.9 ? 0.18 : 0.315));
    rect(dark, x - 1, y + 7, 3, rail - y - 7);
    rect("#51779b", x, y + 8, 1, rail - y - 8);
    line(dark, x - 1, y + 7, x + side * 6, y, 2);
    line("#829ecc", x, y + 7, x + side * 6, y);
    const bulb = x + side * 11;
    for(let k=0;k<5;k++)rect("#719dcd",x-2,rail-12-k*2,5,.5);
    line("#b5d8ff",x,y+9,x,rail-24,.5);
    rect("#0d152a", bulb - 6, y - 1, 13, 3);
    poly("#8fe3ff12", bulb - 5, y + 2, bulb + 5, y + 2, bulb + 26, rail + 10, bulb - 26, rail + 10);
    glow(bulb, y + 10, 25, "#5dcaff85", 46);
    glow(bulb, y + 1, 13, "#8eedffcf");
    rect("#ffffff", bulb - 5, y + 1, 11, 2);
    rect("#bcfaff", bulb - 4, y + 3, 9);
    glow(bulb, rail + 6, 50, "#71dfff48", 11);
    for (let i = 0; i < 160; i++)
      rect("#54befb46", bulb + Math.floor(rng(34) - 17), rail + 4 + rng(h * 0.24), 1 + rng(6));
  }
  for(let i=0;i<190;i++){
    const depth=rng(h*.18);
    rect("#77d5ff40",sunX+rng(60)-30,rail+4+depth,rng(12),.5);
    rect("#d179c648",tx+rng(38)-18,rail+4+depth,rng(12),.5);
  }
  for (let i = 0; i < 650; i++) {
    const x = rng(w),
      y = rail + 4 + rng(h * 0.25);
    rect(i % 4 ? "#4667bc50" : "#1f71a865", x, y, 2 + rng(10));
  }
  return ctx.canvas;
}

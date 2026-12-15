import { landmarks, trackSurface } from "./trackDetails";
import type { GameState } from "../../application/runtime";
import type { TrackId } from "../../domain/racing/tracks";
import { STAGE_END_M, STAGE_M, PRE_STAGE_M } from "../../domain/burnout/staging";
import { treeLights } from "../../domain/burnout/tree";
import { raceDistances } from "../../domain/racing/distances";
import { brush, random, surface } from "./pixels";
import { cinematicFraming } from "./cinematic";

const palettes = {
  professional: ["#2184d8", "#a5ecff", "#385996", "#fc3c56"],
  international: ["#304fc8", "#ffe4aa", "#664789", "#25ebe3"],
  airport: ["#5266ac", "#ffcdb6", "#765d95", "#f7aa2e"],
  desert: ["#ed5c59", "#ffda7b", "#b54843", "#ffe474"],
  street: ["#050e39", "#1b80b0", "#142356", "#ec3897"],
  industrial: ["#29144f", "#f78886", "#642d56", "#fa8e3a"],
};
export function camera(s: GameState, w: number, h: number, cinematicEnabled = true) {
  const beam = "start" in s.race ? s.race.start.startBeamM : s.staging.originM + STAGE_END_M;
  const pos = s.vehicle.distanceM - beam;
  const age = s.postRace.phase === "idle" ? null : s.tick - s.postRace.finishTick;
  const { nose, scale, blend } = cinematicFraming(age, s.vehicle.speedMps, w, h, !!s.aiMatch,
    cinematicEnabled && !s.settings.reducedMotion && s.settings.graphics === "standard");
  const start = nose - pos * scale;
  // Atlas scroll uses a constant pixels/metre scale, preventing a reverse scroll
  // caused by zooming out hundreds of metres from the origin.
  const baseScale = Math.min(w / 11.8, h * (s.aiMatch ? .133 : .163));
  const scroll = pos * baseScale + w * .54 - nose;
  return { nose, scale, pos, start, finish: start + raceDistances[s.raceDistanceId] * scale, scroll, blend };
}
export function scenery(id: TrackId, density: 1|2 = 2) {
  const [top, bottom, far, accent] = palettes[id],
    randomInt = random(133),
    night = id === "street" || id === "industrial";
  const width = 640;
  const sky = surface(width, 240,density),
    background = surface(width, 240,density),
    near = surface(width, 240,density),
    road = surface(width, 240,density);
  const b = brush(sky);
  b.gradient(0, 137, top, bottom);
  b.oval(night ? "#ffe8c9" : "#fffcd2", 465, 35, 17);
  b.glow(465, 35, 70, "#ffeba072");
  if (night) for (let i = 0; i < 95; i++) b.rect("#f5eaffac", randomInt(width), randomInt(68));
  for (let i = 0; i < 16; i++) {
    const x = randomInt(width - 82),
      y = randomInt(60);
    for (let j = 0; j < 8; j++)
      b.rect(night ? "#d3e8ff10" : "#f7ffff59", x + randomInt(31), y + randomInt(6), 12 + randomInt(40), 2);
  }
  const f = brush(background);
  for (let x = 0; x < width; x += 40) {
    const high = 50 + randomInt(31);
    f.poly(far + "77", x - 60, 100, x, high, x + 80, 100);
    f.poly(far, x - 30, 106, x + 15, high + 13, x + 100, 108);
  }
  if (id === "desert") {
    for (let x = 20; x < width; x += 120) {
      const y = 34 + randomInt(38);
      f.poly("#923847", x - 10, 104, x + 10, y + 20, x + 15, y, x + 35, y, x + 40, y + 17, x + 56, 103);
      f.rect("#ff9051", x + 14, y, 22, 3);
      f.rect("#c94e38", x + 16, y + 5, 6, 43);
    }
  } else if (id === "airport") {
    f.rect("#45375f", 95, 29, 16, 80);
    f.rect("#272743", 86, 20, 34, 15);
    f.rect("#ffd169", 88, 24, 30, 6);
    f.rect("#372750", 102, 5, 2, 16);
    f.rect("#ee4969", 102, 4, 2, 3);
    f.poly("#f5e9ff", 284, 50, 303, 52, 278, 38, 292, 38, 320, 51, 350, 51, 361, 56, 285, 56, 275, 43, 280, 43);
    f.rect("#d93353", 277, 45, 7, 4);
    f.rect("#65547a", 300, 54, 46);
  } else if (night) {
    for (let x = 0; x < width - 12; x += 13) {
      const y = 26 + randomInt(55);
      f.rect("#141933", x, y, 12, 95 - y);
      f.rect(accent, x, y - 2, 12, 2);
      if (id === "industrial") f.rect("#141933", x + 4, y - 15, 4, 17);
      for (let i = 0; i < 14; i++)
        f.rect(i % 2 ? "#ffee87" : "#3fb1df", x + 2 + randomInt(7), y + 3 + randomInt(46), 2);
    }
  } else {
    for (let x = 0; x < width; x += 9) f.oval(far, x, 91 - randomInt(10), 8, 16);
  }
  const a = brush(near);
  if (id === "professional" || id === "international") {
    for (let x = 0; x < width; x += 160) {
      a.rect("#152337", x + 8, 46, 144, 58);
      for (let i = 0; i < 7; i++) {
        a.rect("#516382", x + 8, 52 + i * 7, 144, 3);
        for (let j = 0; j < 32; j++) {
          const px = x + 10 + j * 4.4,
            py = 46 + i * 7 + randomInt(2);
          a.rect(["#83c5db", accent, "#efae67", "#262743", "#f4e6dc"][Math.floor(randomInt(5))], px, py, 3, 5);
          a.rect("#e2ad90", px, py - 2, 2, 2);
        }
      }
      a.rect("#142039", x + 1, 34, 158, 8);
      a.rect(accent, x, 32, 160, 4);
      a.rect("#dfe9ff", x, 31, 160, 1);
      a.rect("#0d1b30", x + 2, 41, 9, 65);
      a.line("#101d37", x + 11, 68, x + 37, 42, 3);
      a.rect("#07132a", x + 133, 16, 2, 16);
      a.rect(accent, x + 135, 16, 17, 8);
    }
  } else if (id === "desert") {
    for (let x = 18; x < width; x += 56) {
      const y = 59 + randomInt(23);
      a.rect("#63334b", x, y, 6, 105 - y);
      a.rect("#63334b", x - 9, y + 12, 22, 5);
      a.rect("#63334b", x - 9, y + 3, 4, 12);
      a.rect("#63334b", x + 11, y + 6, 4, 10);
    }
  } else {
    for (let x = 0; x < width; x += 80) {
      a.rect("#1f2647", x + 5, 68, 71, 35);
      a.rect("#3d4673", x + 6, 65, 66, 7);
      a.rect(accent, x + 5, 72, 72, 2);
      for (let i = 0; i < 8; i++) a.rect("#87bdf1", x + 8 + i * 8, 78, 6, 9);
    }
  }
  for (let x = 0; x < width; x += 160) {
    a.rect("#1a2849", x + 30, 22, 3, 80);
    a.rect("#394460", x + 19, 16, 25, 10);
    for (let j = 0; j < 4; j++) a.rect("#ecfeff", x + 21 + j * 6, 18, 4, 5);
    a.glow(x + 32, 21, 36, "#a7edff89");
  }
  if(density===2)landmarks(id,f,a,accent);
  const r = brush(road);
  r.gradient(108, 132, id === "airport" ? "#758198" : "#384259", "#171d31", "#262e45");
  for (let i = 0; i < 2200; i++)
    r.rect(i % 2 ? "#10152655" : "#b8d8ef1c", randomInt(width), 112 + randomInt(124), randomInt(7) + 1);
  for (const y of [150, 163, 205, 216])
    for (let i = 0; i < 100; i++) r.rect("#0a0f242d", randomInt(width), y + randomInt(4), randomInt(55));
  r.rect("#11162d", 0, 94, width, 18);
  for (let x = 0; x < width; x += 80) {
    r.rect(x % 160 ? "#242d52" : accent, x, 96, 78, 12);
    r.rect("#ffffffbc", x + 5, 101, 55, 2);
    for (let i = 0; i < 4; i++) r.line("#fffceb", x + 63 + i * 3, 105, x + 66 + i * 3, 99);
    r.rect("#f7efff", x, 171, 44, 2);
    r.rect("#fafaff", x, 112, 80, 2);
    r.rect("#f5515f", x, 112, 40, 2);
    r.rect("#eae9f9", x, 231, 80, 5);
    r.rect(accent, x, 231, 40, 5);
    r.rect("#070f22", x, 236, 80, 4);
  }
  if(density===2)trackSurface(r,accent,night);
  return { layers: [sky.canvas, background.canvas, near.canvas, road.canvas], accent };
}
export function drawCourse(ctx: CanvasRenderingContext2D, s: GameState, atlas: ReturnType<typeof scenery>,
    view = camera(s, ctx.canvas.width, ctx.canvas.height)) {
  const { width: w, height: h } = ctx.canvas,
    { pos, scale, start, finish, scroll } = view;
  const { rect, oval, glow } = brush(ctx);
  const length = Math.round((640 * h) / 240);
  atlas.layers.forEach((layer, i) => {
    const factor = [0.025, 0.12, 0.45, 1][i];
    const x0 = -Math.round((((scroll * factor) % length) + length) % length);
    for (let x = x0; x < w; x += length) ctx.drawImage(layer, x, 0, length, h);
  });
  const unit=Math.max(1,h/275);
  if (start >= -4*unit && start <= w+4*unit) {
    rect("#1a2030",start-3*unit,.48*h,6*unit,.48*h);
    rect("#f9fbff",start-unit,.48*h,2*unit,.48*h);
    for(let j=0;j<12;j++)rect("#f1b443",start-3*unit,h*(.48+j*.04),unit,.019*h);
  }
  for (
    let d = Math.max(50, Math.floor(pos / 50) * 50);
    d <= pos + w / scale && d < raceDistances[s.raceDistanceId];
    d += 50
  ) {
    const x = start + d * scale;
    rect("#041026", x - 14, h * 0.39, 28, 14);
    ctx.fillStyle = "#ffea64";
    ctx.textAlign = "center";
    ctx.font = "15px Jersey";
    ctx.fillText(String(d), Math.round(x), Math.round(h * 0.39) + 11);
  }
  if (finish >= -20 && finish < w + 20) {
    const size = Math.ceil((h * 0.48) / 20);
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < 2; j++)
        rect((i + j) % 2 ? "#f4f8ff" : "#101222", finish + (j - 1) * size, 0.48 * h + size * i, size, size);
    rect("#12142d", finish - 3, 0.25 * h, 6, 0.22 * h);
    // The official crossing time is immutable throughout the shutdown area.
    const result=s.race.phase==="finished" ? (s.race.finish.etMs/1000).toFixed(3) : "FINISH";
    const top=h*.24;
    rect("#080e1d",finish-36*unit,top,72*unit,24*unit);
    rect("#84bdd9",finish-36*unit,top,72*unit,unit);
    rect("#ed5a49",finish-35*unit,top+22*unit,70*unit,unit);
    ctx.fillStyle="#ffdc68";ctx.font="bold "+Math.round(13*unit)+"px monospace";
    ctx.textAlign="center";ctx.fillText(result,finish,top+16*unit,65*unit);
  }
  // The road atlas already scrolls without a hard boundary. Mark the dynamically
  // provisioned shutdown area in world metres, after (not instead of) the timing beam.
  const otherRunoff = s.aiMatch?.postRace;
  const runwayM = Math.max(s.postRace.phase === "idle" ? 0 : s.postRace.runoffLengthM,
    !otherRunoff || otherRunoff.phase === "idle" ? 0 : otherRunoff.runoffLengthM);
  if (runwayM > 0) {
    const finishM = raceDistances[s.raceDistanceId];
    const first = Math.max(0, Math.floor((pos - w / scale - finishM) / 50) * 50);
    const last = Math.min(runwayM, pos + w / scale - finishM);
    for (let d = first; d <= last; d += 50) {
      const marker = start + (finishM + d) * scale;
      if (marker < -50 || marker > w + 50) continue;
      rect("#102337", marker - 22, h * .39, 44, 14);
      ctx.fillStyle = "#f9d66b";
      ctx.textAlign = "center";
      ctx.font = "12px Jersey";
      ctx.fillText(d === 0 ? "RUNOFF" : "+" + d + "m", Math.round(marker), Math.round(h * .39) + 10);
    }
  }
  const x = Math.round(start + scale * 1.35);
  if (x < -40 || x > w + 40) return;
  const lights = treeLights(s.tree);
  const offset = s.vehicle.distanceM - s.staging.originM;
  const bulbs = [
    offset >= PRE_STAGE_M && s.staging.phase !== "idle",
    offset >= STAGE_M && s.staging.phase !== "idle",
    ...lights.amber,
    lights.green,
    lights.red,
  ];
  const other = s.aiMatch?.launch;
  const otherLights = other && treeLights(other.tree);
  const rival =
    other && otherLights
      ? [
          other.staging.phase === "pre-stage" ||
            other.staging.phase === "staged" ||
            other.staging.phase === "ready",
          other.staging.phase === "staged" || other.staging.phase === "ready",
          ...otherLights.amber,
          otherLights.green,
          otherLights.red,
        ]
      : null;

  rect("#0a1226", x - 3 * unit, h * 0.39, 6 * unit, h * 0.33);
  rect("#8c9bb3", x - unit, h * 0.39, 2 * unit, h * 0.33);
  rect("#131829", x - 11 * unit, h * 0.71, 22 * unit, 4 * unit);
  bulbs.forEach((on, i) => {
    const y = Math.round(h * 0.36 + i * 11 * unit),
      color = i < 2 ? "#fffbc9" : i < 5 ? "#ffae24" : i === 5 ? "#56ff68" : "#ff1945";
    rect("#101427", x - 13 * unit, y - 6 * unit, 26 * unit, 11 * unit);
    rect("#596988", x - 13 * unit, y - 6 * unit, 26 * unit, unit);
    rect("#05091a",x-unit,y-5*unit,2*unit,10*unit);
    for (const side of [-7, 7]) {
      const px = x + unit * side,
        lit = side < 0 && rival ? rival[i] : on;
      oval("#030819",px,y,4.9*unit);
      oval(lit ? color : "#30394e", px, y, 4 * unit);
      oval(lit ? "#ffffdf" : "#54627b",px-unit,y-1.6*unit,1.9*unit,.65*unit);
      if (lit) {
        glow(px, y, 13 * unit, color + "9a");
        rect("white", px - unit, y - unit, 2 * unit, 2 * unit);
      }
    }
  });
}

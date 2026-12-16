import { brakePaint } from "./body/brakes";
import { drawRim, rimRadius } from "./rims";
import { brush, surface } from "./pixels";
import type { Look } from "./car";
import { pickupRimRadius } from "./visualLayout";

type Brush = ReturnType<typeof brush>;
const black = "#060a12", tread = "#11131e", stone = "#373a47",
  steel = "#5b6477", lip = "#9daabe", silver = "#d3dae0", hi = "#f8ffff";

function tire({ oval, rect }: Brush, type: number, angle: number, rim: number) {
  oval(black, 0,0,16);
  oval("#262936", 0,0,15);
  oval(tread, 0,1,15);
  oval("#1d202c", 0,0,13);
  oval(black, 0,0,rim+1);
  if (type !== 2) {
    for (let i = 0; i < 24; i++) {
      const a = angle + i * Math.PI / 12;
      rect(stone, 14.5*Math.cos(a), 14.5*Math.sin(a));
    }
  }
  if (type === 3) {
    for (let i = 0; i < 6; i++) {
      const a = angle + i * Math.PI / 3;
      rect(steel, 13.5 * Math.cos(a), 13.5 * Math.sin(a), 2, 1);
    }
  }
  if (type === 1 || type === 2) {
    for (const sign of [-1,1])
      for (let i = -4; i <= 4; i++) {
        const a = angle + i * .112;
        rect(type === 1 ? silver : "#ffd05c", sign*13*Math.cos(a), sign*13*Math.sin(a), 1, i%2 ? 1 : 2);
      }
  }
}

// A 15 inch steel wheel spans 18 pixels at 48 pixels per metre.
function stampedSteel({ oval, rect }: Brush, phase: number, brake?: string) {
  oval(steel, 0,0,9);
  oval(silver, 0,-1,8);
  oval(lip, 0,0,8);
  oval(steel, 0,0,7);
  oval(stone, 0,1,6);
  for (let i = 0; i < 12; i++) {
    const a = phase + i * Math.PI / 6;
    const x = 6.6 * Math.cos(a), y = 6.6 * Math.sin(a);
    rect(hi, x-.5, y+.5, 2);
    rect(brake && x < -5 ? brake : black, x-.5, y-.5, 2, 2);
  }
  oval(silver, 0,0,5);
  oval(lip, 0,1,4);
  for (let i = 0; i < 6; i++) {
    const a = phase + i * Math.PI / 3;
    rect(stone, 3 * Math.cos(a), 3 * Math.sin(a));
  }
  oval(stone, 0,0,2);
  oval(black, 0,0,1);
  rect(hi,-1,-2,2);
  rect(hi,-4,-8,5);
}

function forged({ oval, rect, line }: Brush, choice: number, phase: number, r: number, brake?: string) {
  const color = [silver, "#ffbd44", hi, "#ff6b8c"][choice] ?? silver;
  const dark = [steel, "#a55524", "#8497b3", "#ad2e52"][choice] ?? steel;
  oval(color,0,0,r);
  oval(dark,0,0,r-1);
  oval(black,0,0,r-2);
  oval(stone,0,0,r-4);
  rect(brake??"#c82d37",-r+4,-3,2,6);
  const spokes = choice === 1 ? 8 : choice === 2 ? 5 : 6;
  for (let i = 0; i < spokes; i++) {
    const a = phase + i * 2 * Math.PI / spokes;
    const x = (r-2) * Math.cos(a), y = (r-2) * Math.sin(a);
    line(dark,0,0,x,y,2);
    line(color,0,-1,x,y);
    line(hi,0,-1,x*.6,y*.6);
    if (choice === 1) line(color,x*.6,y*.6,x-y*.28,y+x*.28);
  }
  oval(dark,0,0,3);
  oval(black,0,0,2);
  oval(lip,0,0,1);
  rect(hi,-1,-1);
}

export function pickupWheel(frame: number, look: Look, front: boolean) {
  const ctx = surface(33,33);
  ctx.translate(16,16);
  const pen = brush(ctx), phase = frame * Math.PI / 24;
  const compound = (front ? look.frontCompound : look.compound) ?? 0;
  const axle = front ? "front" : "rear";
  const selected = look.rims?.[axle], original = pickupRimRadius(look, axle);
  const rim = selected ? rimRadius(selected, 16, original) : original;
  tire(pen, compound, phase, rim);
  const brake=brakePaint(look);
  if (selected) drawRim(ctx, selected, rim, frame, brake?.palette);
  else if (look.wheel) forged(pen, look.wheel, phase, rim, brake?.fill);
  else if (rim === 9) stampedSteel(pen, phase, brake?.fill);
  else {
    // Rasterize the stamped design on its native grid, then resize only that layer.
    const native = surface(19,19);
    native.translate(9,9);
    stampedSteel(brush(native),phase,brake?.fill);
    ctx.drawImage(native.canvas,-rim,-rim,2*rim+1,2*rim+1);
  }
  return ctx.canvas;
}

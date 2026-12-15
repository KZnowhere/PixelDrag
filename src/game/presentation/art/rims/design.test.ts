import { expect, it } from "vitest";
import { wheelCatalog } from "../../../domain/parts/wheels";
import { rimPixels } from "./design";
import { frames, sizes } from "./raster";

it("preserves the rim boundary, bore and axle pivot through 48 native frames", () => {
  for (const w of wheelCatalog) for (const size of [17,19,21,23,25]) {
    const start = rimPixels(w,size,0).pixels;
    const mask = start.map(v=>Number(v>0));
    const phases = new Set<string>();
    for (let f=0; f<frames; f++) {
      const pixels = rimPixels(w,size,f).pixels;
      expect(pixels.every((p,i)=>Number(p>0)===mask[i] && p<=19)).toBe(true);
      expect(pixels[(pixels.length-1)/2]).toBe(10);
      phases.add(pixels.join(","));
    }
    expect(phases.size).toBeGreaterThanOrEqual(8);
  }
});
it("separates silhouettes even before colorization at master and native sizes", () => {
  for (const size of Object.values(sizes)) {
    const masks = wheelCatalog.map(w => rimPixels(w,size,0).pixels.map(v=>Number(v>0 && v<=9)).join(""));
    expect(new Set(masks).size).toBe(masks.length);
  }
});
it("counts separate spoke runs through the open barrel, including gaps within pairs", () => {
  for (const w of wheelCatalog) {
    const grid = rimPixels(w,128,0);
    const circle = Array.from({length:720},(_,i) => {
      const angle = i * Math.PI / 360;
      const x = Math.round(grid.center + 41 * Math.cos(angle));
      const y = Math.round(grid.center + 41 * Math.sin(angle));
      const v = grid.pixels[y * grid.size + x];
      return v >= 1 && v <= 9;
    });
    const starts = circle.flatMap((v,i) => v && !circle[(i+719)%720] ? [i] : []);
    expect(starts).toHaveLength(w.render.groups * w.render.spokesPerGroup);
    if (w.render.spokesPerGroup === 2) {
      const gaps = starts.map((start,i)=>(starts[(i+1)%12]-start+720)%720);
      expect(gaps.filter(g=>g<50)).toHaveLength(6);
      expect(gaps.filter(g=>g>70)).toHaveLength(6);
    }
  }
});

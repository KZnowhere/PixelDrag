import { expect, it } from "vitest";
import { wheelCatalog } from "../../../domain/parts/wheels";
import { rimPixels } from "./design";
import { frames, sizes } from "./raster";

it("preserves the rim boundary, bore and axle pivot through 48 native frames", () => {
  for (const w of wheelCatalog.slice(0,3)) for (const size of [17,19,21,23,25]) {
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
    const masks = wheelCatalog.slice(0,3).map(w => rimPixels(w,size,0).pixels.map(v=>Number(v>0 && v<=9)).join(""));
    expect(new Set(masks).size).toBe(masks.length);
  }
});

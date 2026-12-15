import { expect, it } from "vitest";
import { brake, dot, frames, plate, sample, sizes, tau } from "./raster";

it("centers the face on odd and even grids and leaves transparent corners", () => {
  for (const size of Object.values(sizes)) {
    const grid = plate(size);
    sample(grid, () => 1);
    expect(grid.pixels[0]).toBe(0);
    expect(grid.pixels).toEqual(grid.pixels.slice().reverse());
    dot(grid, 0, 0, .11, 3);
    expect(grid.pixels.filter(v => v === 3).length).toBeGreaterThan(0);
  }
});
it("leaves the caliper fixed through a full rotation", () => {
  for (let i = 0; i < frames; i++)
    expect(brake(-.6, 0, .6, Math.PI, i * tau / frames, false)).toBe(16);
});

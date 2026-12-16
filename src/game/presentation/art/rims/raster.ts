import { surface } from "../pixels";

/** Index zero is transparent. Only 1–9 are painted metal. The rest are fixed
 * barrel, rotor, caliper, lug and bore colors shared across all finishes. */
const hardware = [0x080c17, 0x111728, 0x252e40, 0x374356, 0x506077, 0x8b1833, 0xe63640, 0xff825c, 0xb8c9d9, 0xf6ffff];
export type Palette = readonly [number, number, number, number, number, number, number, number, number];
export const tau = 2 * Math.PI;
export const frames = 48;
export const sizes = { master:64, preview:128, thumbnail:48, garage:23, gameplay:19 } as const;

export function plate(size: number) {
  return { size, radius: size / 2, center: (size - 1) / 2, pixels: new Uint8Array(size * size) };
}
export type Plate = ReturnType<typeof plate>;

export function sample(grid: Plate, paint: (x: number, y: number, distance: number, angle: number) => number) {
  const { center, size, radius, pixels } = grid;
  for (let i = 0; i < pixels.length; i++) {
    const x = i % size - center, y = Math.floor(i / size) - center;
    const d = Math.hypot(x, y);
    if (d < radius) pixels[i] = paint(x / radius, y / radius, d / radius, Math.atan2(y, x));
  }
}

// Brake hardware stays in chassis coordinates. Vent holes move with the rotor.
export function brake(x: number, y: number, d: number, angle: number, phase: number, small: boolean) {
  if (d > .79) return 10;
  if (x < -.49 && x > -.76 && Math.abs(y) < .26 && d < .78)
    return y < -.18 ? 17 : x > -.57 || y > .17 ? 15 : 16;
  if (d > .71) return 11;
  if (small) return d < .51 ? 11 : 12;
  if (d < .4) return 10;
  if (d > .68) return 14;
  if (Math.abs(d - .615) < .024 && Math.cos(20 * (angle - phase)) > .87) return 11;
  if (Math.abs(d - .495) < .019) return 12;
  return Math.sin(2 * angle + .9) > .3 ? 13 : 12;
}

export function dot(grid: Plate, cx: number, cy: number, radius: number, ink: number) {
  const x = cx * grid.radius + grid.center, y = cy * grid.radius + grid.center;
  const r = radius * grid.radius;
  if (r < .72) {
    grid.pixels[Math.round(y) * grid.size + Math.round(x)] = ink;
    return;
  }
  for (let j = Math.ceil(y - r); j <= y + r; j++)
    for (let i = Math.ceil(x - r); i <= x + r; i++)
      if ((i - x) ** 2 + (j - y) ** 2 <= r * r) grid.pixels[j * grid.size + i] = ink;
}

export function colorize(grid: Plate, palette: Palette, mask = false, caliper?: readonly number[]) {
  const ctx = surface(grid.size, grid.size), image = ctx.createImageData(grid.size, grid.size);
  const colors = [0, ...palette, ...hardware];
  if (caliper) colors.splice(15,3,...caliper);
  grid.pixels.forEach((v, i) => {
    if (!v || (mask && v > 9)) return;
    const color = mask ? v * 0x1b1b1b : colors[v];
    image.data.set([color >> 16, color >> 8 & 255, color & 255, 255], i * 4);
  });
  ctx.putImageData(image, 0, 0);
  return ctx.canvas;
}

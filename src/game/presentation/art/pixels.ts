/** Native resolution integer raster. No antialiased diagonals on the pixel grid. */
// Logical units stay tied to the manifest. Rasterize contours on the destination grid.
export type Density = 1 | 2 | 3;
const grids = new WeakMap<CanvasRenderingContext2D, Density>();
export function surface(w: number, h: number, density: Density = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w*density);
  canvas.height = Math.round(h*density);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  if (density>1) { grids.set(ctx,density); ctx.scale(density,density); }
  return ctx;
}
export function random(seed: number) {
  return (limit = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296) * limit;
  };
}
export function brush(ctx: CanvasRenderingContext2D) {
  const d = grids.get(ctx) ?? 1;
  const snap = (v:number) => Math.round(v*d)/d;
  const rect = (color: string, x: number, y: number, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(snap(x), snap(y), snap(w), snap(h));
  };
  const line = (color: string, x: number, y: number, x2: number, y2: number, size = 1) => {
    const n = Math.max(1, Math.ceil(d*Math.max(Math.abs(x2 - x), Math.abs(y2 - y))));
    for (let i = 0; i <= n; i++) rect(color, x + ((x2 - x) * i) / n, y + ((y2 - y) * i) / n, size, size);
  };
  const oval = (color: string, x: number, y: number, rx: number, ry = rx) => {
    for (let row = -Math.floor(ry*d); row <= ry*d; row++) {
      const i = row/d;
      const span = snap(rx * Math.sqrt(1 - (i / (ry + 0.1)) ** 2));
      rect(color, x - span, y + i, span * 2 + 1/d, 1/d);
    }
  };
  const poly = (color: string, ...points: number[]) => {
    const ys = points.filter((_, i) => i % 2);
    for (let row = Math.floor(d*Math.min(...ys)); row <= Math.ceil(d*Math.max(...ys)); row++) {
      const y=row/d;
      const cuts: number[] = [];
      for (let i = 0; i < points.length; i += 2) {
        const j = (i + 2) % points.length,
          y1 = points[i + 1],
          y2 = points[j + 1];
        if ((y1 <= y && y < y2) || (y2 <= y && y < y1))
          cuts.push(points[i] + ((y - y1) * (points[j] - points[i])) / (y2 - y1));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) rect(color, cuts[i], y, cuts[i + 1] - cuts[i] + 1/d, 1/d);
    }
  };
  const glow = (x: number, y: number, r: number, color: string, height = r) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, height / r);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  };
  const gradient = (y: number, height: number, ...colors: string[]) => {
    const g = ctx.createLinearGradient(0, y, 0, y + height);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    ctx.fillStyle = g;
    ctx.fillRect(0, y, ctx.canvas.width/d, height);
  };
  return { rect, oval, poly, line, glow, gradient };
}

import type { CosmeticWheel } from "../../../domain/parts/wheels";
import { brake, dot, frames, plate, sample, tau } from "./raster";

type Face = {
  width: number; root: number; flare: number; lip: number; hub: number; bore: number;
  lugs: number; clock: number; depth: number; nativeWidth: number;
};
// Widths and distances are normalized to face radius except the minimum native half-width.
const faces: Record<CosmeticWheel["render"]["profile"], Face> = {
  thick:    { width:.134, root:.075, flare:.021, lip:.126, hub:.315, bore:.104, lugs:6, clock:0, depth:2, nativeWidth:1.08 },
  slim:     { width:.052, root:.056, flare:.016, lip:.106, hub:.258, bore:.084, lugs:5, clock:.5, depth:1, nativeWidth:.74 },
  sculpted: { width:.085, root:.037, flare:.050, lip:.084, hub:.344, bore:.105, lugs:5, clock:0, depth:3, nativeWidth:.94 },
  // The five-spoke reference is provisional. Its profile can change independently.
  concave:  { width:.166, root:.129, flare:.047, lip:.149, hub:.35, bore:.112, lugs:5, clock:0, depth:4, nativeWidth:1.42 },
  rounded:  { width:.051, root:.046, flare:.004, lip:.154, hub:.298, bore:.105, lugs:6, clock:0, depth:2, nativeWidth:.54 },
  "ultra-slim": { width:.034, root:.037, flare:.006, lip:.065, hub:.267, bore:.11, lugs:5, clock:0, depth:1, nativeWidth:.517 },
};

const clamp = (n: number) => Math.max(0, Math.min(1,n));
const shade = (n: number) => Math.max(1, Math.min(9, Math.round(n)));
const wrap = (n: number, step: number) => n - Math.round(n / step) * step;

export function rimPixels(wheel: CosmeticWheel, size: number, frame: number) {
  const { profile, groups } = wheel.render;
  const f = faces[profile];
  const paired = wheel.render.spokesPerGroup === 2, wire = profile === "ultra-slim";
  const grid = plate(size), small = size < 36;
  const step = tau / groups, phase = tau * frame / frames;
  const offset = phase - Math.PI / 2 + step * f.clock;
  const lip = small ? Math.max(.98 / grid.radius, f.lip) : f.lip;

  sample(grid, (x, y, d, angle) => {
    // Consistent overhead light, a cool return on the lower right and sharp specular arcs.
    const light = -.45 * x - .89 * y;
    const shine = Math.cos(2 * angle - 1.85);
    if (d >= 1 - lip) {
      const edge = (1 - d) / lip;
      if (small) return shade(5.3 + 1.7 * light + 2 * shine);
      if (paired && edge > .42) return edge < .59 ? 2 : edge < .81 ? shade(6 + 2 * shine) : 3;
      if (edge < .13) return 2;
      if (edge < .46) return shade(6.6 + light + 2.6 * shine);
      if (edge < .72) return shade(4.3 + 2 * light + 1.3 * shine);
      return shade(2.7 - 1.6 * light + shine);
    }
    if (d < f.hub) {
      const bevel = d / f.hub;
      if (bevel > .84) return shade(4.1 + 3.2 * light / f.hub);
      return shade(2.8 - light * 3);
    }
    const a = wrap(angle - offset, step);
    const depth = clamp((d - f.hub) / (1 - lip - f.hub));
    // Matched parallel rails, with a two-pixel center spacing at native size.
    const distance = d * Math.sin(a);
    const separation = small ? Math.max(.109, 1.03 / grid.radius) : .105;
    const side = paired ? Math.abs(distance) - separation : distance;
    const width = f.width + f.root * (1 - depth) ** 4 + f.flare * depth ** 5;
    const edge = side / (small ? Math.max(f.nativeWidth / grid.radius, width) : width);
    if (Math.abs(edge) > 1) return brake(x, y, d, angle, phase, small);
    const spec = Math.sin(angle - .85);
    const slope = depth * f.depth + .85 * light;
    if (small) {
      if (profile === "concave") return shade(4.8 + slope * .7 + (edge < -.5 ? 2 : 0));
      if (wire) return shade(7 + light + .6 * shine);
      if (paired) return shade(5.5 + slope + spec);
      if (profile === "sculpted") return edge < -.08 ? shade(6 + slope) : shade(2.4 + slope);
      return shade(5 + slope + (edge < -.4 ? 1.5 : edge > .65 ? -2 : 0));
    }
    if (profile === "concave") {
      if (Math.abs(edge) > .76) return shade(4.2 + slope + spec * 2.2);
      return shade(3.8 + 3.8 * depth ** 1.6 + light + (edge < -.51 ? 2 : 0));
    }
    if (paired) return shade(3.5 + slope + 3 * (1 - edge ** 2) + spec * edge);
    if (wire) return shade(5 + slope + (edge < -.12 ? 2 : edge > .64 ? -2 : 0));
    if (Math.abs(edge) > .84) return shade(2 + slope * .4 + Math.sign(edge) * spec);
    if (Math.abs(edge) > .58) return shade(5.5 + slope + 2.9 * Math.sign(edge) * spec);
    if (profile === "sculpted") {
      if (Math.abs(edge) < .12) return shade(6.2 + slope);
      return shade(3.3 + slope + 1.6 * Math.sign(edge) * spec);
    }
    return shade(4.6 + slope + .6 * shine);
  });

  // Recesses rotate around the actual pivot. The tiny grid uses isolated lug highlights.
  for (let i = 0; i < f.lugs; i++) {
    const a = offset + i * tau / f.lugs, r = f.hub * (wire ? .74 : .64);
    const x = r * Math.cos(a), y = r * Math.sin(a);
    if (!small) {
      dot(grid, x, y + .012, .052, 6);
      dot(grid, x, y, .049, 10);
      dot(grid, x, y, .027, 14);
    }
    dot(grid, x, y - (small ? 0 : .012), .013, small ? 7 : 18);
  }
  dot(grid, 0, 0, f.bore + (small ? 0 : .031), 6);
  dot(grid, 0, 0, f.bore, 10);
  if (!small && !wire) {
    dot(grid, 0, 0, f.bore * .77, 3);
    dot(grid, -.012, -.023, f.bore * .52, 5);
  }
  return grid;
}

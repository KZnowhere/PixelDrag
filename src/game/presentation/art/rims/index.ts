import { wheelCatalog, type Rim } from "../../../domain/parts/wheels";
import { rimPixels } from "./design";
import { palette } from "./palettes";
import { colorize } from "./raster";
export function rimSprite(rim: Pick<Rim, "id" | "finish">, size: number, frame = 0, mask = false, caliper?: readonly number[]) {
  const wheel = wheelCatalog.find(w => w.id === rim.id);
  if (!wheel) throw Error("Unknown rim");
  return colorize(rimPixels(wheel, size, frame), palette(rim.finish), mask, caliper);
}

/** Place a native odd grid over the existing hub, retaining at least two tire pixels. */
export function rimRadius(rim: Rim, tire: number, stock: number) {
  return Math.min(tire - 2, stock + (rim.size === "plus" ? 1 : 0));
}

export function drawRim(ctx: CanvasRenderingContext2D, rim: Rim, radius: number, frame: number, caliper?: readonly number[]) {
  ctx.drawImage(rimSprite(rim, radius * 2 + 1, frame, false, caliper), -radius, -radius);
}

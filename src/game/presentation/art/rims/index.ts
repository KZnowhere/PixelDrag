import { wheelCatalog, type Rim } from "../../../domain/parts/wheels";
import { rimPixels } from "./design";
import { palette } from "./palettes";
import { colorize } from "./raster";
export function rimSprite(rim: Pick<Rim, "id" | "finish">, size: number, frame = 0, mask = false) {
  const wheel = wheelCatalog.find(w => w.id === rim.id);
  if (!wheel) throw Error("Unknown rim");
  return colorize(rimPixels(wheel, size, frame), palette(rim.finish), mask);
}

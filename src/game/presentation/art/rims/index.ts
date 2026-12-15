import { wheelCatalog, type WheelId, type WheelFinishId } from "../../../domain/parts/wheels";
import { rimPixels } from "./design";
import { palette } from "./palettes";
import { colorize } from "./raster";
export type Rim = { readonly id: WheelId; readonly finish: WheelFinishId };
export function rimSprite(rim: Rim, size: number, frame = 0, mask = false) {
  const wheel = wheelCatalog.find(w => w.id === rim.id);
  if (!wheel) throw Error("Unknown rim");
  return colorize(rimPixels(wheel, size, frame), palette(rim.finish), mask);
}

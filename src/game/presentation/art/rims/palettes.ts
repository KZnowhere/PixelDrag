import type { WheelFinishId } from "../../../domain/parts/wheels";
import type { Palette } from "./raster";
const colors: Partial<Record<WheelFinishId, Palette>> = {
  bronze: [0x281719,0x482721,0x67402b,0x875232,0xa76d40,0xc78b51,0xecad66,0xffcd88,0xffe8b9],
  gunmetal: [0x101320,0x202538,0x303747,0x414b5a,0x586375,0x748194,0x929fb2,0xbbc8d4,0xe2edf1],
};
export function palette(id: WheelFinishId) {
  const values = colors[id];
  if (!values) throw Error("Unknown wheel finish");
  return values;
}

import { it, expect } from "vitest";
import { wheelFinishIds, wheelCatalog, selectRims, rimSelection } from "../../../domain/parts/wheels";
import { palette } from "./palettes";
import { rimPixels } from "./design";

it("provides 72 face/paint combinations with nine ordered tones and fixed hardware", () => {
  const seen = new Set<string>();
  for (const w of wheelCatalog) {
    const grid = rimPixels(w,64,0);
    for (const id of wheelFinishIds) {
      const tones = palette(id);
      expect(tones.length).toBe(9);
      expect(new Set(tones).size).toBe(9);
      expect(Object.isFrozen(tones)).toBe(true);
      const light = tones.map(v=> (v>>16)*.3 + (v>>8&255)*.59 + (v&255)*.11);
      expect(light).toEqual([...light].sort((a,b)=>a-b));
      seen.add(Array.from(grid.pixels, v=> v>0 && v<=9 ? tones[v-1] : v).join(","));
    }
  }
  expect(seen.size).toBe(72);
});
it("varies finishes independently on the same design and falls back to the correct default", () => {
  const stock = selectRims({}, "both", rimSelection("wheel_02"));
  const draft = selectRims(stock,"rear",rimSelection("wheel_02","racing-white","plus"));
  expect(draft.front?.finish).toBe("bronze");
  expect(draft.rear?.finish).toBe("racing-white");
  expect(stock.rear?.finish).toBe("bronze");
  expect(selectRims(draft, "front", null)).toEqual({rear:draft.rear});
  expect(selectRims(draft, "both", null)).toEqual({});
  expect(()=>rimSelection("wheel_01", "invalid" as never)).toThrow();
  expect(()=>palette("constructor" as never)).toThrow();
});

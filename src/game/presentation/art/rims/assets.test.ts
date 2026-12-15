import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { wheelCatalog } from "../../../domain/parts/wheels";
import { frames, sizes } from "./raster";

it("ships exactly six neutral sets with every catalog PNG, indexed mask and 48 native frames",()=>{
  const base = join(process.cwd(),"public/assets/wheels");
  expect(readdirSync(base).sort()).toEqual(wheelCatalog.map(w=>w.id));
  const masters = new Set<string>();
  for (const wheel of wheelCatalog) {
    const files = { ...wheel.sprites, thumbnail:wheel.thumbnail, mask:wheel.id+"/mask" };
    expect(readdirSync(join(base,wheel.id)).sort()).toEqual(Object.keys(files).map(k=>k+".png").sort());
    for (const [role,key] of Object.entries(files)) {
      expect(key).toBe(wheel.id+"/"+role);
      const png = readFileSync(join(base,key+".png"));
      expect(png.subarray(0,8).toString("hex")).toBe("89504e470d0a1a0a");
      const size = role==="mask" ? sizes.master : sizes[role as keyof typeof sizes];
      expect([png.readUInt32BE(16),png.readUInt32BE(20)],key).toEqual(role==="animation"
        ? [sizes.gameplay*8,sizes.gameplay*frames/8] : [size,size]);
      if (role==="master") masters.add(png.toString("base64"));
    }
  }
  expect(masters.size).toBe(6);
});

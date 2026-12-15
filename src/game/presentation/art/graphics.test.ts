import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import sharp from "sharp";
import { wheelCatalog } from "../../domain/parts/wheels";
import { manifests } from "./manifest";
import { wheelPlacement } from "./visualLayout";

it("decodes the entire HD inventory and verifies distinct, non-empty pixel artwork", async()=>{
  const root=join(process.cwd(),"public/assets/hd");
  const ids=["garage","garage-compact","dealership",...wheelCatalog.map(w=>w.id)];
  expect(readdirSync(root).sort()).toEqual(ids.map(id=>id+".png").sort());
  const hashes=new Set<string>();
  for(const id of ids){
    const wheel=id.startsWith("wheel_");
    const png=readFileSync(join(root,id+".png"));
    const {data,info}=await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    expect([info.width,info.height],id).toEqual(wheel?[96,96]:[id==="garage-compact"?640:880,480]);
    const pixels=new Uint32Array(data.buffer,data.byteOffset,data.length/4);
    expect(new Set(pixels).size,id).toBeGreaterThan(wheel?10:150);
    expect(data[3],id).toBe(wheel?0:255);
    expect(pixels.filter(p=>p!==0).length,id).toBeGreaterThan(pixels.length*.65);
    hashes.add(createHash("sha256").update(data).digest("hex"));
  }
  expect(hashes.size).toBe(9);
});
it("retains both mount centers and tire contact lines at every raster tier",()=>{
  for(const m of Object.values(manifests)) for(const axle of ["front","rear"] as const){
    const {center,radius}=m[axle];
    for(const d of [1,2,3]){
      const {x,y,width,height}=wheelPlacement(m,axle);
      expect((x+radius)*d).toBe(center.x*d);
      expect((y+radius)*d).toBe((center.y-m.height)*d);
      expect(width*d).toBe(height*d);
      for(const travel of [0,1,3,12]){
        const compressed=wheelPlacement(m,axle,travel);
        expect((compressed.y+compressed.height)*d).toBe((y+height)*d);
      }
    }
  }
});

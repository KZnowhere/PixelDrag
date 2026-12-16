import { bodyParts } from "../../domain/body/catalog";
import { test,expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { assets } from "./assets";
import { catalogParts } from "../../domain/store";
import { wheelCatalog } from "../../domain/parts/wheels";
import { vehicleContent } from "../../domain/vehicles/catalog";

test("art inventory accounts for every vehicle, part and source sprite",()=>{
  const vehicles=Object.values(assets.vehicles);
  expect(vehicles.map(v=>v.vehicleId)).toEqual(["kairo-d300-ec-2026"]);
  expect(new Set(vehicles.map(m=>m.assetId)).size).toBe(vehicles.length);
  expect([...assets.parts,...wheelCatalog.map(w=>"part-"+w.id),...bodyParts.map(v=>"part-"+v.id)]).toEqual(catalogParts.map(p=>"part-"+p.id));
  const paths=wheelCatalog.flatMap(w=>[...Object.values(w.sprites),w.thumbnail,w.id+"/mask"].map(key=>"wheels/"+key+".png"));
  for(const v of vehicles){
    const pkg=vehicleContent.getPackage(v.vehicleId);
    if(!pkg)continue;
    const folder=pkg.visual.manifestPath.replace(/^\/?(public\/)?assets\//,"").replace(/manifest\.json$/,"");
    for(const role of ["body","front-wheel","rear-wheel","paint-mask","thumbnail","windows"])paths.push(folder+role+".png");
  }
  const files=readdirSync("public/assets",{recursive:true,encoding:"utf8"}).filter(f=>f.endsWith(".png")&&!f.startsWith("hd/"));
  expect(files.sort()).toEqual(paths.sort());
  for(const file of files){
    const data=readFileSync("public/assets/"+file);
    expect(data.readUInt32BE(0)).toBe(0x89504e47);
    expect(data.readUInt32BE(16)*data.readUInt32BE(20)).toBeGreaterThan(16);
  }
});

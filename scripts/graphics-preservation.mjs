// Compare to a fixed release inventory. No update mode in CI.
import {buildSync} from "esbuild";
import {createHash} from "node:crypto";
import {readFileSync,readdirSync} from "node:fs";
import {deepStrictEqual} from "node:assert";
const {outputFiles}=buildSync({bundle:true,write:false,platform:"node",format:"esm",
  stdin:{resolveDir:process.cwd(),contents:`
    import {vehicleRegistry as registry} from "./src/game/domain/vehicles/catalog";
    import {catalogParts} from "./src/game/domain/store";
    import {manifests} from "./src/game/presentation/art/manifest";
    const ids=list=>list.map(item=>item.id);
    export default {vehicles:ids(registry.listVehicles()), engines:ids(registry.listEngines()),
      transmissions:ids(registry.listTransmissions()), parts:ids(catalogParts), manifests};
  `}});
const catalog=(await import("data:text/javascript;base64,"+Buffer.from(outputFiles[0].contents).toString("base64"))).default;
deepStrictEqual(catalog.vehicles,["kairo-d300-ec-2026"]);
for (const [key,size] of Object.entries({engines:6,transmissions:9,parts:53})){
  deepStrictEqual([catalog[key].length,new Set(catalog[key]).size],[size,size]);
}
const sources=[];
for(const root of ["public/assets","src/game/content","src/game/domain/physics","src/game/domain/powertrain","src/game/domain/parts","src/game/domain/racing"]){
  for(const entry of readdirSync(root,{recursive:true,withFileTypes:true})){
    if(!entry.isFile())continue;
    const path=(entry.parentPath+"/"+entry.name).replaceAll("\\","/");
    if(path.startsWith("public/assets/hd/")||path.endsWith(".test.ts"))continue;
    const bytes=readFileSync(path);
    sources.push({path,sha256:createHash("sha256").update(bytes).digest("hex"),
      ...(path.endsWith(".png")?{width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)}:{})});
  }
}
sources.sort((a,b)=>a.path<b.path?-1:1);
const result=JSON.stringify({catalog,sources},null,2);
if(process.argv.includes("--print")) console.log(result);
else {
  deepStrictEqual(JSON.parse(result),JSON.parse(readFileSync("docs/graphics-v2/preservation.json","utf8")));
  console.log(sources.length+" original files and catalog metadata match the PVR08 inventory");
}

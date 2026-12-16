// Capture only against the audited factory release. On KB builds run without flags.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { deepStrictEqual } from "node:assert";
import { execFileSync } from "node:child_process";
import { withWheelArt } from "./wheel-browser.mjs";

const release = "7235c2da992c07a82c48e61548cfb3a908222a49";
const dir = "docs/kd300-modular-body/";
const sample = await withWheelArt(`
  import { manifests } from "./src/game/presentation/art/manifest";
  import { showcase, vehicleBody } from "./src/game/presentation/art/car.ts";
  import { resolveLook } from "./src/game/presentation/art/visualLayout";
  const model=manifests["kairo-d300-ec-2026"];
  window.factory=()=>{
    const look=resolveLook(model);
    const png=canvas=>canvas.toDataURL().split(",")[1];
    return {
      ids:Object.keys(manifests), model, samples:[1,2,3].map(d=>({
        body:png(vehicleBody(model,look,d)),
        showroom:png(showcase(model,look,false,d,"showroom")),
        garage:png(showcase(model,look,false,d,"garage")),
      })),
    };
  };
`, page=>page.evaluate(()=>window.factory()));
const master = Buffer.from(sample.samples[2].showroom,"base64");
const expected = {release, ...sample, samples:sample.samples.map(row =>
  Object.fromEntries(Object.entries(row).map(([k, b64])=>[
    k, createHash("sha256").update(Buffer.from(b64,"base64")).digest("hex"),
  ]))
)};
if (process.argv.includes("--capture")) {
  if (execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim()!==release)
    throw Error("Only the unmodified FR release can establish this baseline");
  execFileSync("git",["diff","--exit-code","HEAD","--","src","public"]);
  writeFileSync(dir+"factory.json", JSON.stringify(expected,null,2)+"\n");
  writeFileSync(dir+"factory.png", master);
}
deepStrictEqual(expected, JSON.parse(readFileSync(dir+"factory.json","utf8")));
deepStrictEqual(master,readFileSync(dir+"factory.png"));
console.log("Factory manifest and nine D300 renders match the FR release");

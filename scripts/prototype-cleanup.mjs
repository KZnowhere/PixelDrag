import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
function read(p){return fs.readFileSync(path.join(root,p),"utf8")}
function files(p){return fs.readdirSync(path.join(root,p),{withFileTypes:true}).flatMap(d=>d.isDirectory()?files(path.join(p,d.name)):[path.join(p,d.name)]);}
test("there is no prototype chassis or compatibility catalog",()=>{
  assert.equal(fs.existsSync(path.join(root,"src/game/domain/vehicles/stock.ts")),false);
  const catalog=read("src/game/domain/vehicles/catalog.ts");
  assert.match(catalog,/export const vehicleRegistry = packageVehicleRegistry/);
  assert.match(read("src/game/domain/vehicles/availability.ts"),/export const playableCatalog = productionCatalog/);
  const all=files("src").filter(p=>/\.(ts|tsx)$/.test(p)&&!/\.test\.ts$/.test(p)&&!p.endsWith("registryTestInputs.ts"));
  const obsolete=/\b(?:prototypeCatalog|prototypeVehicle|DEFAULT_VEHICLE_ID|fixtureCatalog|PIXELDRAG_FIXTURE_BUILD|NEXT_PUBLIC_PIXELDRAG_TEST_FIXTURES)\b/;
  for(const p of all)assert.doesNotMatch(read(p),obsolete,p);
  for(const p of ["next.config.mjs","playwright.config.ts","playwright.catalog.config.ts","playwright.visual.config.ts","scripts/verify-catalog.mjs","scripts/verify-post-race.mjs"])
    assert.doesNotMatch(read(p),/PIXELDRAG_FIXTURE_BUILD|NEXT_PUBLIC_PIXELDRAG_TEST_FIXTURES|\.next-fixtures/,p);
});

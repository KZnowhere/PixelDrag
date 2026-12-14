import { describe,it,expect } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import baseline from "../../../../docs/cp01-parts-preservation.json";
import { parts,partRegistry,equipmentSlot } from "../store";
import { styleOptions,truckOptions } from "./style";
describe("CP08 original content preservation",()=>{
  it("retains original catalog identities, descriptions, prices, classifications and free trim choices",()=>{
    expect(parts.map(p=>({id:p.id,slot:p.slot,name:p.name,priceCredits:p.price,stat:p.stat})))
      .toEqual(baseline.parts.map(({id,slot,name,priceCredits,stat})=>({id,slot,name,priceCredits,stat})));
    expect(parts.map(p=>partRegistry.get(p.id).kind)).toEqual(baseline.parts.map(p=>p.classification));
    expect(new Set(parts.map(equipmentSlot)).size).toBe(30);
    expect(styleOptions).toEqual(baseline.styles.generic);
    expect(truckOptions).toEqual(baseline.styles.kairo);
  });
  it("preserves original released vehicle assets and physical equations byte-for-byte",()=>{
    const protectedFiles=baseline.preserveBlobBaseline.filter(row=>
      /^(public\/assets\/|src\/game\/content\/|src\/game\/domain\/(physics|powertrain)\/)/.test(row.path));
    expect(protectedFiles.length).toBeGreaterThan(0);
    for (const row of protectedFiles) {
      const bytes=readFileSync(resolve(process.cwd(),row.path));
      const hash=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
      expect(hash,row.path).toBe(row.gitBlobSha);
    }
  });
});

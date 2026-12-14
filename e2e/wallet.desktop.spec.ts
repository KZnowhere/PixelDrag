import {test,expect} from "@playwright/test";
import {build} from "esbuild";
import type {} from "./fixtures/wallet-browser";
import type {TransactionRequest} from "../src/game/domain/economy/ledger";
test("F14 real browser wallet CAS, duplicate retry, quota and reload",async({page,context})=>{
 const bundle=await build({entryPoints:["e2e/fixtures/wallet-browser.ts"],bundle:true,write:false,platform:"browser",format:"iife",
   define:{"process.env.NEXT_PUBLIC_PIXELDRAG_TEST_FIXTURES":'"1"'}});
 const code=bundle.outputFiles[0].text;
 await context.route("**/wallet-fixture",route=>route.fulfill({contentType:"text/html",body:"<html><body>Test-only wallet fixture</body></html>"}));
 await page.goto("/wallet-fixture");await page.addScriptTag({content:code});
 await page.evaluate(()=>window.walletTest.create());
 const other=await context.newPage();await other.goto("/wallet-fixture");await other.addScriptTag({content:code});
 const a:TransactionRequest={id:"buy-a",kind:"vehiclePurchase",reference:"car-a",amount:9000};
 const b:TransactionRequest={id:"buy-b",kind:"vehiclePurchase",reference:"car-b",amount:9000};
 const results=await Promise.all([page.evaluate(a=>window.walletTest.transact(1,a),a),other.evaluate(b=>window.walletTest.transact(1,b),b)]);
 expect(results.filter(r=>r.ok)).toHaveLength(1);
 expect(results.find(r=>!r.ok)).toMatchObject({error:expect.stringContaining("Save changed in another tab")});
 const winner=results[0].ok?a:b;
 await page.reload();await page.addScriptTag({content:code});
 const before=await page.evaluate(()=>window.walletTest.read());
 expect(before.profiles[0].current.progress.player?.credits).toBe(6000);
 expect(before.profiles[0].current.progress.player?.ledger?.entries).toHaveLength(1);
 const retry=await page.evaluate(w=>window.walletTest.transact(1,w),winner);
 expect(retry).toMatchObject({ok:true,replayed:true});
 expect(await page.evaluate(()=>window.walletTest.read())).toEqual(before);
 const reward:TransactionRequest={id:"reward",kind:"raceReward",reference:"race-1",amount:500};
 const denied=await page.evaluate(async r=>{
  const original=Storage.prototype.setItem;
  Storage.prototype.setItem=function(){throw new DOMException("Quota","QuotaExceededError");};
  try{return await window.walletTest.transact(2,r);}finally{Storage.prototype.setItem=original;}
 },reward);
 expect(denied).toMatchObject({ok:false,error:expect.stringContaining("Quota")});
 expect(await page.evaluate(()=>window.walletTest.read())).toEqual(before);
 expect(await page.evaluate(r=>window.walletTest.transact(2,r),reward)).toMatchObject({ok:true,receipt:{after:6500}});
 // Wait for this tab to observe revision 3 before testing duplicate-reference rejection at that revision.
 await expect.poll(()=>other.evaluate(async()=> (await window.walletTest.read()).revision)).toBe(3);
 expect(await other.evaluate(r=>window.walletTest.transact(3,{...r,id:"duplicate"}),reward)).toMatchObject({ok:false,error:expect.stringContaining("already recorded")});
 const end=await other.evaluate(()=>window.walletTest.read());
 expect(end.profiles[0].current.progress.player?.credits).toBe(6500);
 expect(end.profiles[0].current.progress.player?.ledger?.entries).toHaveLength(2);
});

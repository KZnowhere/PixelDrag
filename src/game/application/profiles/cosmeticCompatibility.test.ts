import { describe,it,expect,vi } from "vitest";
import { createProfileRepository,parseProfileSnapshot,type ProfileStore } from "./repository";
import { createPlayerProfile } from "../../domain/player";
import { emptyProgression,parseProgression } from "../../domain/progression";
import { acquire,parts,stock,toggle,quantity } from "../../domain/store";
import { createCatalogAvailability } from "../../domain/vehicles/availability";
import { encodeCupLock } from "../../domain/parts/cupLock";
import { advanceCup } from "../../domain/cup";
import { makeSave,parseSave } from "../save/schema";
import { defaultBindings } from "../input/bindings";
import { defaultSettings } from "../settings";
const id="123e4567-e89b-42d3-a456-426614174000",model="kairo-d300-ec-2026";
const availability=createCatalogAvailability([model]), time=new Date("2026-12-15T00:00:00Z");
const tip=parts.find(p=>p.id==="titanium")!,header=parts.find(p=>p.id==="header")!;
const request={id:"tip-buy",kind:"partPurchase" as const,reference:tip.id,amount:tip.price};
const field=Array.from({length:7},(_,i)=>({vehicle:model,seed:i+1,difficulty:1}));
function fixture() {
  let saved:unknown=null;
  const store:ProfileStore={read:async()=>saved,commit:vi.fn(async(rev,next)=>{
    if(parseProfileSnapshot(saved).revision!==rev)throw Error("Conflict");
    saved=JSON.parse(JSON.stringify(next));
  })};
  return {repo:createProfileRepository(store,availability),store};
}
function doc(activeCup=false) {
  const p=acquire(emptyProgression(),"truck",model,availability);
  const progression=parseProgression({...p,parts:[{id:"legacy-part",partId:"unlisted-history",quantity:3}],
    ...(activeCup?{bracket:{version:1,id:"legacy-cup",cup:"stock",owner:"truck",round:1,
      lock:encodeCupLock(p.vehicles[0]),field,opponents:[field[0],field[2],field[3]]}}:{})});
  return makeSave({player:{...createPlayerProfile(id,"CP07"),progression},bindings:defaultBindings,settings:defaultSettings},time);
}
describe("CP07 repository economy and saved compatibility",()=>{
  it("commits cosmetic purchase atomically, retries once and rejects altered price or inventory callback",async()=>{
    const {repo,store}=fixture();await repo.create(0,doc());
    await expect(repo.transact(1,id,{...request,amount:1},time)).rejects.toThrow("price");
    await expect(repo.transact(1,id,request,time,p=>stock(stock(p,tip,1),tip,1))).rejects.toThrow("mismatch");
    const first=await repo.transact(1,id,request,time,p=>stock(p,tip,1));
    const retry=await repo.transact(1,id,request,time,()=>{throw Error("must not run");});
    expect(retry.replayed).toBe(true);expect(retry.receipt).toEqual(first.receipt);
    expect(store.commit).toHaveBeenCalledTimes(2);
    const current=(await repo.get(id))!.current;
    expect(current.progress.player?.credits).toBe(doc().progress.player!.credits-tip.price);
    expect(quantity(current.progress.player!.progression!,tip)).toBe(1);
    expect(current.progress.player?.progression?.parts[0]).toEqual(doc().progress.player!.progression!.parts[0]);
    expect(parseSave(JSON.parse(JSON.stringify(current)))).toEqual(current);
  });
  it("does not sell reserved cosmetics, permits sale after unequip and retains historical inventory",async()=>{
    const {repo}=fixture();await repo.create(0,doc());
    await repo.transact(1,id,request,time);
    const current=(await repo.get(id))!.current,player=current.progress.player!,p=player.progression!;
    const equipped=toggle(p,p.vehicles[0],tip,availability);
    await repo.save(2,id,makeSave({...current.progress,player:{...player,progression:equipped}},time));
    const sale={id:"tip-sale",kind:"partSale" as const,reference:tip.id,amount:Math.floor(tip.price/2)};
    await expect(repo.transact(3,id,sale,time)).rejects.toThrow("No spare parts");
    const removed=toggle(equipped,equipped.vehicles[0],tip,availability);
    await repo.save(3,id,makeSave({...current.progress,player:{...player,progression:removed}},time));
    const result=await repo.transact(4,id,sale,time);
    expect(result.snapshot.profiles[0].current.progress.player?.progression?.parts).toEqual(doc().progress.player!.progression!.parts);
  });
  it("retains the paid event, allows cosmetics only and prevents backup resurrection",async()=>{
    const {repo}=fixture();await repo.importProfile(0,doc(true));
    await expect(repo.transact(1,id,{...request,id:"header-buy",reference:header.id,amount:header.price},time)).rejects.toThrow("Cup build");
    await repo.transact(1,id,request,time);
    const current=(await repo.get(id))!.current,player=current.progress.player!,p=player.progression!;
    const equipped=toggle(p,p.vehicles[0],tip,availability);
    const modified=makeSave({...current.progress,player:{...player,progression:equipped}},time);
    await repo.save(2,id,modified);
    expect((await repo.get(id))!.current.progress.player?.progression?.bracket).toEqual(p.bracket);
    const closed=makeSave({...modified.progress,player:{...player,progression:advanceCup(equipped,false)}},time);
    await repo.save(3,id,closed);
    await expect(repo.restore(4,id,modified)).rejects.toThrow();
    expect((await repo.get(id))!.current.progress.player?.progression?.cupHistory?.[0]).toEqual({id:"legacy-cup",cup:"stock",wins:1});
  });
  it("leaves the wallet and inventory untouched on failed atomic storage commit",async()=>{
    const {repo,store}=fixture();await repo.create(0,doc());const before=await repo.read();
    vi.mocked(store.commit).mockRejectedValueOnce(Error("Quota"));
    await expect(repo.transact(1,id,request,time)).rejects.toThrow("Quota");
    expect(await repo.read()).toEqual(before);
    await repo.transact(1,id,request,time);
    expect(quantity((await repo.get(id))!.current.progress.player!.progression!,tip)).toBe(1);
  });
});


it("retains historical row IDs on purchase and rejects uncharged inventory edits", async()=>{
  const {repo}=fixture();
  const initial=doc(),player=initial.progress.player!,p=player.progression!;
  const old={id:"shop-titanium",partId:"historical-unlisted",quantity:2};
  const withHistory=makeSave({...initial.progress,player:{...player,progression:{...p,parts:[old]}}},time);
  await repo.create(0,withHistory);
  const before=await repo.read();
  await expect(repo.save(1,id,makeSave({...initial.progress,player:{...player,progression:stock(p,tip,1)}},time))).rejects.toThrow("Inventory");
  expect(await repo.read()).toEqual(before);
  await repo.transact(1,id,request,time);
  const next=(await repo.get(id))!.current.progress.player!.progression!;
  expect(next.parts).toEqual([old,{id:"shop-titanium-1",partId:"titanium",quantity:1}]);
});

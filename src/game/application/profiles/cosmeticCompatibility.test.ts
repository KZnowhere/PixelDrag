import { option } from "../../domain/body/catalog";
import { equipBody } from "../../domain/store";
import { historicalLoadouts, materializeHistoricalLoadout } from "../../domain/vehicles/historicalLoadouts.testSupport";
import { conversionPreview } from "../../domain/workshop";
import { rimSelection, wheelCatalog } from "../../domain/parts/wheels";
import { describe,it,expect,vi } from "vitest";
import { createProfileRepository,parseProfileSnapshot,type ProfileStore } from "./repository";
import { createPlayerProfile } from "../../domain/player";
import { emptyProgression,parseProgression } from "../../domain/progression";
import { acquire,parts,stock,toggle,quantity,equipRims,wheelOptions,appearance,restoreFactoryAppearance } from "../../domain/store";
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

describe("axle cosmetics with the shared profile ledger",()=>{
  const wheel=wheelCatalog[1];
  const buy={...request,id:"wheel-buy",reference:wheel.id,amount:wheel.price};
  it("deduplicates both retries and repeat purchases and preserves an unrelated profile",async()=>{
    const {repo}=fixture(), initial=doc(), player=initial.progress.player!;
    const otherId="123e4567-e89b-42d3-a456-426614174001";
    const other=makeSave({...initial.progress,player:{...player,id:otherId,credits:1}},time);
    await repo.create(0,initial);
    await repo.create(1,other);
    await expect(repo.transact(2,otherId,buy,time)).rejects.toThrow("Insufficient");
    await expect(repo.transact(2,id,{...buy,amount:1},time)).rejects.toThrow("Invalid part");
    await expect(repo.transact(2,id,{...buy,reference:"wheel_07"},time)).rejects.toThrow("Invalid part");
    const first=await repo.transact(2,id,buy,time);
    expect((await repo.transact(2,id,buy,time)).replayed).toBe(true);
    await expect(repo.transact(3,id,{...buy,id:"other-order"},time)).rejects.toThrow("already owned");
    expect(await repo.read()).toEqual(first.snapshot);
    const updated=(await repo.get(id))!.current.progress.player!;
    expect(updated.credits).toBe(player.credits-wheel.price);
    expect(quantity(updated.progression!,wheel)).toBe(1);
    expect((await repo.get(otherId))!.current).toEqual(other);
  });
  it("migrates legacy saves without grants and persists split fitment through a paid cup",async()=>{
    const {repo}=fixture(), legacy=doc(true);
    await repo.importProfile(0,legacy);
    expect(wheelOptions((await repo.get(id))!.current.progress.player!.progression!).every(o=>!o.owned)).toBe(true);
    await repo.transact(1,id,buy,time);
    await repo.transact(2,id,{...buy,id:"rear",reference:"wheel_05"},time);
    const before=(await repo.get(id))!.current, player=before.progress.player!, p=player.progression!, car=p.vehicles[0];
    const front=rimSelection("wheel_02","metallic-blue","plus"),rear=rimSelection("wheel_05","champagne-gold");
    const paired=equipRims(p,car,"both",front,availability);
    const split=equipRims(paired,car,"rear",rear,availability);
    await repo.save(3,id,makeSave({...before.progress,player:{...player,progression:split}},time));
    const loaded=(await repo.get(id))!.current.progress.player!, garage=loaded.progression!;
    expect(loaded.credits).toBe(player.credits);
    expect(garage.bracket).toEqual(p.bracket);
    expect(garage.parts).toEqual(p.parts);
    expect(garage.vehicles[0].rims).toEqual({front,rear});
    expect(appearance(garage.vehicles[0]).rims).toEqual({front,rear});
    const reset=equipRims(garage,car,"front",null,availability);
    expect(reset.vehicles[0].rims).toEqual({rear});
    expect(parseProgression(equipRims(reset,car,"both",null,availability))).toEqual(p);
    expect(restoreFactoryAppearance(garage,car,availability).vehicles[0].rims).toBeUndefined();
  });
  it("shares one unlock while keeping the two vehicles' finishes and axles independent",()=>{
    const all=createCatalogAvailability([model]);
    const one=stock(doc().progress.player!.progression!,wheel,1);
    const two=parseProgression({...one,vehicles:[...one.vehicles,{id:"second",configuration:{vehicleId:"prototype-rwd",engineId:"petrol-i6-turbo",transmissionId:"manual-6-sport"}}]});
    const front=rimSelection(wheel.id,"metallic-red"),rear=rimSelection(wheel.id,"matte-black","plus");
    const first=equipRims(two,two.vehicles[0],"front",front,all);
    expect(()=>equipRims(first,two.vehicles[1],"rear",rear,all)).toThrow("unavailable");
    const saved=parseProgression({...first,vehicles:[first.vehicles[0],{...first.vehicles[1],rims:{rear}}]});
    expect(quantity(saved,wheel)).toBe(1);
    expect(saved.vehicles.map(v=>v.rims)).toEqual([{front},{rear}]);
    expect(wheelOptions(saved,"truck")[1]).toMatchObject({owned:true,front:true,rear:false});
    expect(wheelOptions(saved,"second")[1]).toMatchObject({owned:true,front:false,rear:true});
  });
  it("rejects unowned, malformed or unavailable edits and retains existing hardware and trim",()=>{
    const p=doc().progress.player!.progression!,car=p.vehicles[0],choice=rimSelection(wheel.id);
    expect(()=>equipRims(p,car,"front",choice,availability)).toThrow("Unowned");
    const gear=toggle(stock(stock(p,tip,1),wheel,1),car,tip,availability);
    const base={...gear,vehicles:[{...gear.vehicles[0],style:{wheelOverride:2}}]};
    for(const rims of [{front:{...choice,grip:5}},{middle:choice},{rear:{...choice,finish:"bad"}},
        {front:{...choice,size:44}},{front:rimSelection("wheel_03")},{rear:{id:"wheel_01"}}])
      expect(()=>parseProgression({...p,vehicles:[{...car,rims}]})).toThrow();
    expect(()=>equipRims(base,car,"both",choice,createCatalogAvailability([]))).toThrow();
    const fitted=equipRims(base,car,"both",choice,availability);
    expect(appearance(fitted.vehicles[0])).toMatchObject({wheel:2,pipe:1,rims:{front:choice,rear:choice}});
    expect(parseProgression(equipRims(fitted,car,"both",null,availability))).toEqual(parseProgression(base));
  });
});


it("FR03 rejects retired bundled service inventory grants without charging the wallet", async () => {
  const {repo,store}=fixture();
  await repo.create(0,doc());
  const before=await repo.read();
  const bundle={id:"retired-build",kind:"service" as const,reference:"truck",amount:header.price+tip.price};
  await expect(repo.transact(1,id,bundle,time,p=>stock(stock(p,header,1),tip,1))).rejects.toThrow("Inventory changes require a valid parts transaction");
  expect(await repo.read()).toEqual(before);
  expect(store.commit).toHaveBeenCalledTimes(1);
  const purchase={id:"individual-header",kind:"partPurchase" as const,reference:header.id,amount:header.price};
  await repo.transact(1,id,purchase,time,p=>toggle(stock(p,header,1),p.vehicles[0],header,availability));
  const saved=(await repo.get(id))!.current.progress.player!;
  expect(saved.credits).toBe(doc().progress.player!.credits-header.price);
  expect(saved.progression?.vehicles[0].installed).toEqual([header.id]);
});


it("FR03 rejects even the previously canonical Street Diesel service quote", async () => {
  const {repo,store}=fixture();
  await repo.create(0,doc());
  const before=await repo.read();
  const p=before.profiles[0].current.progress.player!.progression!;
  const loadout=historicalLoadouts[1];
  const candidate=materializeHistoricalLoadout(p,"truck",loadout);
  const conversion=conversionPreview(p.vehicles[0],{transmissionId:loadout.transmissionId,layout:"RWD"});
  const amount=conversion.cost+loadout.items.reduce((sum,partId)=>sum+parts.find(part=>part.id===partId)!.price,0);
  await expect(repo.transact(1,id,{id:"old-canonical-quote",kind:"service",reference:"truck",amount},time,()=>candidate.next))
    .rejects.toThrow("Inventory changes require a valid parts transaction");
  expect(await repo.read()).toEqual(before);
  expect(store.commit).toHaveBeenCalledTimes(1);
});

describe("KB07 body equipment and existing profile service",()=>{
  it("isolates ownership, rejects invalid orders and restores the actual saved body during a paid cup",async()=>{
    const {repo}=fixture(), initial=doc(true), player=initial.progress.player!;
    const otherId="123e4567-e89b-42d3-a456-426614174001";
    const other=makeSave({...initial.progress,player:{...player,id:otherId,credits:1}},time);
    const panel=option("doors","carbon"), buy={...request,id:"order-carbon",reference:panel.id,amount:panel.price};
    await repo.importProfile(0,initial);
    await repo.create(1,other);
    await expect(repo.transact(2,otherId,buy,time)).rejects.toThrow("Insufficient");
    await expect(repo.transact(2,id,{...buy,amount:1},time)).rejects.toThrow("Invalid part");
    await repo.transact(2,id,buy,time);
    expect((await repo.transact(2,id,buy,time)).replayed).toBe(true);
    await expect(repo.transact(3,id,{...buy,id:"second-order"},time)).rejects.toThrow("already owned");
    const purchased=(await repo.get(id))!.current, owner=purchased.progress.player!;
    expect(owner.credits).toBe(player.credits-panel.price);
    const p=owner.progression!, car=p.vehicles[0];
    const fitted= equipBody(equipBody(p,car,panel.id),car,option("rearBumper","removed").id);
    const save=makeSave({...purchased.progress,player:{...owner,progression:fitted}},time);
    await repo.save(3,id,save);
    const reloaded=(await repo.get(id))!.current;
    expect(reloaded.progress.player!.progression!.vehicles[0].body).toEqual({doors:"carbon",rearBumper:"removed"});
    expect(reloaded.progress.player!.progression!.bracket).toEqual(p.bracket);
    const factory=restoreFactoryAppearance(fitted,car);
    await repo.save(4,id,makeSave({...purchased.progress,player:{...owner,progression:factory}},time));
    const backup=(await repo.get(id))!.backup!;
    expect(backup).toEqual(reloaded);
    await repo.restore(5,id,backup);
    expect((await repo.get(id))!.current).toEqual(reloaded);
    expect((await repo.get(otherId))!.current).toEqual(other);
    await expect(repo.restore(6,id,initial)).rejects.toThrow("Wallet");
  });
});

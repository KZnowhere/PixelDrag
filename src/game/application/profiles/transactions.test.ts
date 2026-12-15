import {ownedGarage} from "../ownedRuntime.testSupport";
import {describe,it,expect,vi} from "vitest";
import {createProfileRepository,parseProfileSnapshot,type ProfileStore,type ProfileSnapshot} from "./repository";
import {createProfileSession} from "./session";
import {createGameRuntime} from "../runtime";
import {createPlayerProfile} from "../../domain/player";
import {makeSave,parseSave} from "../save/schema";
import {defaultBindings} from "../input/bindings";
import {defaultSettings} from "../settings";
import {SaveConflictError} from "../save/storage";
import {planTransaction,parseWalletLedger,type TransactionRequest} from "../../domain/economy/ledger";
const a="123e4567-e89b-42d3-a456-426614174000",b="123e4567-e89b-42d3-a456-426614174001";
const time=new Date("2026-01-01T00:00:00.000Z");
const buy:TransactionRequest={id:"buy-1",kind:"vehiclePurchase",reference:"kairo-d300-ec-2026",amount:9000};
const reward:TransactionRequest={id:"reward-1",kind:"raceReward",reference:"race-1",amount:500};
function fixture(){
 let stored:unknown=null;
 const store:ProfileStore={read:async()=>stored,commit:vi.fn(async(expected:number,next:ProfileSnapshot)=>{
  if(parseProfileSnapshot(stored).revision!==expected)throw new SaveConflictError();
  stored=JSON.parse(JSON.stringify(next));
 })};
 const repo=createProfileRepository(store);
 return {repo,store};
}
const doc=(id=a)=>makeSave({player:createPlayerProfile(id,"Driver"),bindings:defaultBindings,settings:defaultSettings},time);
describe("E02 atomic transaction processing",()=>{
 it("commits balance and receipt in one revision and reloads consistently",async()=>{
  const {repo,store}=fixture();await repo.create(0,doc());
  const result=await repo.transact(1,a,buy,time);
  expect(result.receipt).toMatchObject({before:15000,after:6000,direction:"debit",amount:9000});
  expect(result.snapshot.revision).toBe(2);expect(store.commit).toHaveBeenCalledTimes(2);
  const current=(await repo.get(a))!.current;
  expect(current.progress.player?.credits).toBe(6000);
  expect(current.progress.player?.ledger?.entries).toEqual([result.receipt]);
  expect(parseSave(JSON.parse(JSON.stringify(current)))).toEqual(current);
  expect((await repo.get(a))?.backup).toEqual(doc());
 });
 it("replays identical transaction after reload even with stale revision, rejects reused IDs",async()=>{
  const {repo,store}=fixture();await repo.create(0,doc());
  const first=await repo.transact(1,a,buy,time);
  const retry=await createProfileRepository(store).transact(1,a,buy,time);
  expect(retry.replayed).toBe(true);expect(retry.receipt).toEqual(first.receipt);
  expect(store.commit).toHaveBeenCalledTimes(2);
  await expect(repo.transact(2,a,{...buy,amount:1},time)).rejects.toThrow("different payload");
 });
 it("prevents duplicate race reward even with another transaction ID",async()=>{
  const {repo,store}=fixture();await repo.create(0,doc());await repo.transact(1,a,reward,time);
  await expect(repo.transact(2,a,{...reward,id:"reward-2"},time)).rejects.toThrow("already recorded");
  expect((await repo.get(a))?.current.progress.player?.credits).toBe(15500);expect(store.commit).toHaveBeenCalledTimes(2);
 });
 it("rejects insufficient balance and leaves complete persisted snapshot unchanged",async()=>{
  const {repo,store}=fixture();await repo.create(0,doc());const before=await repo.read();
  await expect(repo.transact(1,a,{...buy,amount:15001},time)).rejects.toThrow("Insufficient");
  expect(await repo.read()).toEqual(before);expect(store.commit).toHaveBeenCalledOnce();
 });
 it("rejects concurrent stale writer, and retry cannot overspend",async()=>{
  const {repo,store}=fixture();await repo.create(0,doc());
  const other=createProfileRepository(store);
  const out=await Promise.allSettled([repo.transact(1,a,buy,time),other.transact(1,a,{...buy,id:"buy-2"},time)]);
  expect(out.filter(x=>x.status==="fulfilled")).toHaveLength(1);
  expect(out.find(x=>x.status==="rejected")).toMatchObject({reason:expect.any(SaveConflictError)});
  await expect(other.transact(2,a,{...buy,id:"buy-3"},time)).rejects.toThrow("Insufficient");
 });
 it("keeps transaction IDs scoped to profile and preserves other profiles",async()=>{
  const {repo}=fixture();await repo.create(0,doc());await repo.create(1,doc(b));
  await repo.transact(2,a,buy,time);expect((await repo.get(b))?.current).toEqual(doc(b));
  await repo.transact(3,b,buy,time);
  expect((await repo.get(a))?.current.progress.player?.credits).toBe(6000);
  expect((await repo.get(b))?.current.progress.player?.credits).toBe(6000);
 });
 it("preserves wallet through ordinary saves and rejects rollback/import",async()=>{
  const {repo}=fixture();await repo.create(0,doc());await repo.transact(1,a,buy,time);
  await expect(repo.save(2,a,doc())).rejects.toThrow("Wallet changes");
  const current=(await repo.get(a))!.current;
  await repo.save(2,a,makeSave({...current.progress,player:{...current.progress.player!,name:"Renamed"}},time));
  expect((await repo.get(a))?.current.progress.player?.ledger).toEqual(current.progress.player?.ledger);
 });
 it("does not publish a receipt or modify runtime when commit fails; retry succeeds",async()=>{
  const {repo,store}=fixture(),game=createGameRuntime(),session=createProfileSession(game,repo,()=>time);
  await session.create(a,"Driver");const before=game.getSnapshot();
  vi.mocked(store.commit).mockRejectedValueOnce(new Error("Quota"));
  await expect(session.transact(buy)).rejects.toThrow("Quota");
  expect(game.getSnapshot()).toBe(before);expect((await repo.read()).revision).toBe(1);
  expect(await session.transact(buy)).toMatchObject({after:6000});
  expect(game.getSnapshot().player?.credits).toBe(6000);
  expect(game.getSnapshot().vehicle).toBe(before.vehicle);
  expect(session.getSnapshot().dirty).toBe(false);
 });
 it("does not redirect a queued transaction to a different active profile",async()=>{
  const {repo}=fixture(),game=createGameRuntime(),session=createProfileSession(game,repo,()=>time);
  await session.create(a,"Alpha");await session.create(b,"Beta");
  const switching=session.select(a),tx=session.transact(buy);
  await switching;await expect(tx).rejects.toThrow("Active profile changed");
  expect((await repo.get(a))?.current.progress.player?.credits).toBe(15000);
  expect((await repo.get(b))?.current.progress.player?.credits).toBe(15000);
 });
 it("does not adopt newer revision from a replay and overwrite another tab's profile edits",async()=>{
  const {repo}=fixture(),game=createGameRuntime(),session=createProfileSession(game,repo,()=>time);
  await session.create(a,"Alpha");await session.transact(buy);
  const remote=(await repo.get(a))!.current;
  await repo.save(2,a,makeSave({...remote.progress,player:{...remote.progress.player!,name:"Remote"}},time));
  await expect(session.transact(buy)).rejects.toBeInstanceOf(SaveConflictError);
  expect(session.getSnapshot().canSave).toBe(false);
  expect((await repo.get(a))?.current.progress.player?.name).toBe("Remote");
  expect(game.getSnapshot().player?.name).toBe("Alpha");
 });
 it("validates chain, balance, duplicate IDs, kind and invalid amount",()=>{
  const p=planTransaction(15000,undefined,buy,time.toISOString());
  expect(()=>parseWalletLedger(p.ledger,6001)).toThrow("balance");
  expect(()=>parseWalletLedger({...p.ledger,entries:[{...p.receipt,before:1}]},6000)).toThrow("chain");
  expect(()=>parseWalletLedger({...p.ledger,entries:[p.receipt,p.receipt]},6000)).toThrow("Duplicate");
  expect(()=>planTransaction(15000,undefined,{...buy,kind:"bad" as "vehiclePurchase"},time.toISOString())).toThrow("kind");
  expect(()=>planTransaction(15000,undefined,{...buy,amount:-1},time.toISOString())).toThrow();
 });
});

describe("F14 wallet recovery boundaries",()=>{
 it("preserves legacy opening balance across multiple payments and profile reload",async()=>{
  const {repo,store}=fixture();
  await repo.create(0,makeSave({...doc().progress,player:{...doc().progress.player!,credits:12345}},time));
  await repo.transact(1,a,reward,time);
  const result=await repo.transact(2,a,buy,time);
  expect(result.receipt.after).toBe(3845);
  const restored=(await createProfileRepository(store).get(a))!.current.progress.player!;
  expect(restored.ledger?.openingBalance).toBe(12345);
  expect(restored.ledger?.entries).toHaveLength(2);
  expect(restored.credits).toBe(3845);
 });
 it("rejects transaction before an active profile is selected",async()=>{
  const {repo,store}=fixture(),session=createProfileSession(createGameRuntime(),repo);
  await session.initialize();
  await expect(session.transact(reward)).rejects.toThrow("Active profile changed");
  expect(store.commit).not.toHaveBeenCalled();
 });
});

it("commits purchases once and rejects a debit if a fitment edit fails",async()=>{
 const {acquire,stock,toggle,parts}=await import("../../domain/store");
 const {repo}=fixture();await repo.create(0,doc());
 const change=vi.fn((p:ReturnType<typeof import("../../domain/progression").emptyProgression>)=>acquire(p,"coupe","kairo-d300-ec-2026"));
 await repo.transact(1,a,buy,time,change);
 await repo.transact(1,a,buy,time,change);
 expect(change).toHaveBeenCalledTimes(1);
 const item=parts[1],request={...buy,id:"part1",kind:"partPurchase" as const,reference:item.id,amount:item.price};
 await expect(repo.transact(2,a,request,time,p=>toggle(p,p.vehicles[0],item))).rejects.toThrow();
 expect((await repo.get(a))!.current.progress.player!.credits).toBe(6000);
 await repo.transact(2,a,request,time,p=>toggle(stock(p,item,1),p.vehicles[0],item));
 const p=(await repo.get(a))!.current.progress.player!.progression!;
 expect(p.vehicles[0].installed).toEqual(["radial"]);
 expect(()=>stock(p,item,-1)).toThrow();
 expect(stock(toggle(p,p.vehicles[0],item),item,-1).parts).toHaveLength(0);
});

it("persists a verified result and its wallet in one revision with rollback protection",async()=>{
 const {settleFinish}=await import("../../domain/economy/settlement");
 const {repo,store}=fixture();
 const original=doc();
 const start=makeSave({...original.progress,player:{...original.progress.player!,progression:ownedGarage()}},time);
 await repo.create(0,start);
 const player=settleFinish(start.progress.player!,{id:"finish",trackId:"airport",distanceId:"mile",vehicleId:"kairo-d300-ec-2026",rtMs:202,etMs:30102,trapMps:80,completedAt:time.toISOString()},"player",{difficulty:3});
 const paid=makeSave({...start.progress,player},time);
 await expect(repo.save(1,a,paid)).rejects.toThrow(/Wallet/);
 const forged=planTransaction(player.credits,player.ledger,{...reward,id:"fake"},time.toISOString());
 await expect(repo.settle(1,a,makeSave({...start.progress,player:{...player,ledger:forged.ledger,credits:forged.balance}},time))).rejects.toThrow();
 const result=await repo.settle(1,a,paid);
 expect(result.revision).toBe(2);
 expect((await repo.get(a))!.current).toEqual(paid);
 await expect(repo.settle(1,a,paid)).rejects.toThrow(SaveConflictError);
 await expect(repo.settle(2,a,paid)).rejects.toThrow();
 await expect(repo.save(2,a,start)).rejects.toThrow(/Wallet/);
 expect(store.commit).toHaveBeenCalledTimes(2);
});

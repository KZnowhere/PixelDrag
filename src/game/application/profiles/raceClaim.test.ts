import {ownedGarage} from "../ownedRuntime.testSupport";
import {describe,it,expect,vi} from "vitest";
import {createProfileRepository,parseProfileSnapshot,type ProfileStore,type ProfileSnapshot} from "./repository";
import {createProfileSession} from "./session";
import {createGameRuntime} from "../runtime";
import {createPlayerProfile} from "../../domain/player";
import {makeSave} from "../save/schema";
import {defaultBindings} from "../input/bindings";
import {defaultSettings} from "../settings";
import {SaveConflictError} from "../save/storage";
import {parsePendingRace} from "../../domain/economy/pendingRace";
const a="123e4567-e89b-42d3-a456-426614174000",b="123e4567-e89b-42d3-a456-426614174001";
const now=new Date("2026-12-15T00:00:00.000Z");
const doc=(id=a)=>makeSave({player:{...createPlayerProfile(id,"Driver"),progression:ownedGarage()},bindings:defaultBindings,settings:defaultSettings},now);
const pending=(id=a,outcome:"player"|"opponent"|"tie"="player")=>parsePendingRace({playerId:id,
  pass:{id:"finish-one",completedAt:now.toISOString(),vehicleId:"kairo-d300-ec-2026",trackId:"professional",distanceId:"quarter",rtMs:100,etMs:11000,trapMps:60},
  outcome,rules:{difficulty:1}},id)!;
function fixture(){
 let stored:unknown=null;
 const store:ProfileStore={read:async()=>stored,commit:vi.fn(async(expected:number,next:ProfileSnapshot)=>{
   if(parseProfileSnapshot(stored).revision!==expected)throw new SaveConflictError();
   stored=JSON.parse(JSON.stringify(next));
 })};
 return {repo:createProfileRepository(store),store};
}
async function stage(repo:ReturnType<typeof createProfileRepository>,outcome:"player"|"opponent"|"tie"="player"){
 const start=doc();await repo.create(0,start);
 const queued=makeSave({...start.progress,player:{...start.progress.player!,pendingRace:pending(a,outcome)}},now);
 await repo.save(1,a,queued);return queued;
}
describe("FL06 durable claim",()=>{
 it("persists pending without paying; reloads and atomically claims exactly once",async()=>{
   const {repo,store}=fixture(),queued=await stage(repo);
   const fresh=createProfileRepository(store);
   expect((await fresh.get(a))!.current).toEqual(queued);
   const game=createGameRuntime(),session=createProfileSession(game,fresh,()=>now,{selectSingle:true});
   await session.initialize();expect(game.getSnapshot().player?.pendingRace?.pass.id).toBe("finish-one");
   expect(game.getSnapshot().player?.credits).toBe(15000);
   game.reset();game.start();
   expect(game.getSnapshot().status).toBe("paused");
   expect(game.getSnapshot().player?.pendingRace?.pass.id).toBe("finish-one");
   await session.claimRace("finish-one");
   const paid=(await fresh.get(a))!.current.progress.player!;
   expect(paid.pendingRace).toBeUndefined();expect(paid.stats.racesCompleted).toBe(1);
   expect(paid.credits).toBeGreaterThan(15000);expect(paid.ledger?.entries).toHaveLength(1);
   expect(game.getSnapshot().player).toEqual(paid);
   const repeat=await fresh.claimRace(2,a,"finish-one",now);
   expect(repeat.replayed).toBe(true);expect(store.commit).toHaveBeenCalledTimes(3);
 });
 it("keeps the pending result intact after a failed commit and retries",async()=>{
   const {repo,store}=fixture(),queued=await stage(repo);
   vi.mocked(store.commit).mockRejectedValueOnce(new Error("Quota"));
   await expect(repo.claimRace(2,a,"finish-one",now)).rejects.toThrow("Quota");
   expect((await repo.get(a))!.current).toEqual(queued);
   expect((await repo.claimRace(2,a,"finish-one",now)).replayed).toBe(false);
 });
 it("prevents concurrent duplicate claims, stale saves and cross-profile claims",async()=>{
   const {repo,store}=fixture(),queued=await stage(repo);
   await repo.create(2,doc(b));
   await expect(repo.claimRace(3,b,"finish-one",now)).rejects.toThrow("Pending race not found");
   const out=await Promise.allSettled([repo.claimRace(3,a,"finish-one",now),createProfileRepository(store).claimRace(3,a,"finish-one",now)]);
   expect(out.filter(x=>x.status==="fulfilled")).toHaveLength(1);
   expect((await repo.get(a))!.current.progress.player!.ledger?.entries).toHaveLength(1);
   await expect(repo.save(4,a,queued)).rejects.toThrow();
   expect((await repo.get(b))!.current).toEqual(doc(b));
 });
 it.each(["opponent","tie"] as const)("claims %s result once even without a victory payout",async outcome=>{
   const {repo}=fixture();await stage(repo,outcome);
   const result=await repo.claimRace(2,a,"finish-one",now);
   expect(result.record.xp).toBe(15);
   expect((await repo.claimRace(2,a,"finish-one",now)).replayed).toBe(true);
   expect((await repo.get(a))!.current.progress.player!.stats.racesCompleted).toBe(1);
 });
 it("rejects invalid and cross-identity pending records without silently removing them",()=>{
   const candidate=pending();
   expect(()=>parsePendingRace(candidate,b)).toThrow("profile mismatch");
   expect(()=>parsePendingRace({...candidate,outcome:"noContest"},a)).toThrow("outcome");
   expect(()=>parsePendingRace({...candidate,pass:{...candidate.pass,etMs:NaN}},a)).toThrow("metric");
   expect(()=>parsePendingRace({...candidate,rules:{difficulty:1,cupId:"cup",round:9}},a)).toThrow("event");
 });
 it("blocks restoring a pending backup after a successful claim",async()=>{
   const {repo}=fixture();const queued=await stage(repo,"opponent");
   await repo.claimRace(2,a,"finish-one",now);
   await expect(repo.restore(3,a,queued)).rejects.toThrow("Cannot restore");
 });
 it("blocks replacing or dropping pending results and other purchases",async()=>{
   const {repo}=fixture();const queued=await stage(repo);
   await expect(repo.save(2,a,doc())).rejects.toThrow("Claim pending");
   await expect(repo.save(2,a,makeSave({...queued.progress,player:{...queued.progress.player!,pendingRace:{...pending(),pass:{...pending().pass,id:"another"}}}},now))).rejects.toThrow("Claim pending");
   await expect(repo.transact(2,a,{id:"buy",kind:"vehiclePurchase",reference:"kairo-d300-ec-2026",amount:100},now)).rejects.toThrow("Claim pending");
 });
});

it("rejects a newly queued retired pass through the live save path without changing the profile",async()=>{
  const {repo}=fixture(), initial=doc(), before=await repo.create(0,initial);
  const forged={...pending(),pass:{...pending().pass,vehicleId:"prototype-rwd"}};
  const next=makeSave({...initial.progress,player:{...initial.progress.player!,pendingRace:forged}},now);
  await expect(repo.save(1,a,next)).rejects.toThrow("historical pending race");
  expect(await repo.read()).toEqual(before);
});

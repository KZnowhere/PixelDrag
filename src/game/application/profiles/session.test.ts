import {describe,expect,it,vi} from "vitest";
import {createProfileSession} from "./session";
import {createProfileRepository,parseProfileSnapshot,type ProfileSnapshot,type ProfileStore} from "./repository";
import {createGameRuntime} from "../runtime";
import {defaultBindings} from "../input/bindings";
import {makeSave} from "../save/schema";
import {SaveConflictError} from "../save/storage";
const a="123e4567-e89b-42d3-a456-426614174000",b="123e4567-e89b-42d3-a456-426614174001";
function setup(){
  let stored:unknown=null;
  const store:ProfileStore={read:async()=>stored,commit:vi.fn(async(expected:number,next:ProfileSnapshot)=>{
    if(parseProfileSnapshot(stored).revision!==expected)throw new SaveConflictError();
    stored=JSON.parse(JSON.stringify(next));
  })};
  const repo=createProfileRepository(store),game=createGameRuntime(),session=createProfileSession(game,repo,()=>new Date("2026-01-01T00:00:00.000Z"));
  return {store,repo,game,session};
}
describe("F10 local profile sessions",()=>{
  it("creates separate profiles, switches identity and preserves outgoing preferences/bindings",async()=>{
    const {game,session,repo}=setup();
    await session.initialize();await session.create(a,"Alpha");
    game.updateSettings({masterVolume:23});game.input.setBindings({...defaultBindings,throttle:"ArrowUp"});
    await session.create(b,"Beta");
    expect(game.getSnapshot().player?.id).toBe(b);
    expect(game.input.getSnapshot().bindings.throttle).toBe("KeyW");
    expect(game.getSnapshot().settings.masterVolume).not.toBe(23);
    game.renamePlayer("Beta new");await session.select(a);
    expect(game.getSnapshot().player?.name).toBe("Alpha");
    expect(game.getSnapshot().settings.masterVolume).toBe(23);
    expect(game.input.getSnapshot().bindings.throttle).toBe("ArrowUp");
    expect((await repo.get(b))?.current.progress.player?.name).toBe("Beta new");
  });
  it("clears active simulation and input on switching",async()=>{
    const {game,session}=setup();await session.create(a,"Alpha");await session.create(b,"Beta");
    game.start();game.input.keyDown("KeyW");game.advance(1000/60);
    await session.select(a);
    expect(game.getSnapshot()).toMatchObject({status:"paused",tick:0,aiMatch:null,race:{phase:"idle"}});
    expect(game.input.getSnapshot().held.throttle).toBe(false);
  });
  it("does not switch if the outgoing save fails",async()=>{
    const {game,session,store}=setup();await session.create(a,"Alpha");await session.create(b,"Beta");
    game.renamePlayer("Edited");vi.mocked(store.commit).mockRejectedValueOnce(new Error("Quota"));
    await expect(session.select(a)).rejects.toThrow("Quota");
    expect(game.getSnapshot().player?.name).toBe("Edited");
    expect(session.getProfileSnapshot().activeId).toBe(b);
    expect(session.getSnapshot().dirty).toBe(true);
  });
  it("rejects cross-identity imports and recovers only the active backup",async()=>{
    const {game,session,repo}=setup();await session.create(a,"Alpha");await session.create(b,"Beta");
    const foreign=(await repo.get(a))!.current;
    await expect(session.restore(foreign)).rejects.toThrow("another profile");
    game.renamePlayer("Beta new");await session.save();await session.restoreBackup();
    expect(game.getSnapshot().player?.name).toBe("Beta");
    expect((await repo.get(a))?.current).toEqual(foreign);
  });
  it("serializes overlapping creates and autosaves",async()=>{
    const {game,session,repo}=setup();const off=session.connect();
    await Promise.all([session.create(a,"Alpha"),session.create(b,"Beta")]);
    game.renamePlayer("Beta edited");await session.save();
    expect((await repo.read()).profiles).toHaveLength(2);
    expect((await repo.get(b))?.current.progress.player?.name).toBe("Beta edited");off();
  });
  it("blocks stale writes from another session without dropping unsaved changes",async()=>{
    const {game,session,repo}=setup();await session.create(a,"Alpha");
    const other=createProfileSession(createGameRuntime(),repo);await other.initialize();await other.select(a);
    game.renamePlayer("Winner");await session.save();
    await expect(other.create(b,"Beta")).rejects.toBeInstanceOf(SaveConflictError);
    expect(other.getSnapshot().canSave).toBe(false);
    expect(other.getProfileSnapshot().activeId).toBe(a);
  });
  it("loads profile list without choosing another tab's identity or overwriting it",async()=>{
    const {session,repo}=setup();await session.create(a,"Alpha");
    const game=createGameRuntime(),other=createProfileSession(game,repo);await other.initialize();
    expect(other.getProfileSnapshot().snapshot.profiles).toHaveLength(1);
    expect(game.getSnapshot().player).toBeNull();await other.select(a);
    expect(game.getSnapshot().player?.id).toBe(a);
  });
});

describe("F14 default guest and active profile persistence",()=>{
 it("persists guest preferences without creating a profile and inherits them on first create",async()=>{
  const {game,repo}=setup();
  const session=createProfileSession(game,repo,()=>new Date(),{guest:true});
  await session.initialize();
  game.updateSettings({masterVolume:23});
  game.input.setBindings({...defaultBindings,throttle:"ArrowUp"});
  await session.save();
  expect((await repo.read()).guest?.current.progress.player).toBeNull();
  const fresh=createGameRuntime(),next=createProfileSession(fresh,repo,()=>new Date(),{guest:true});
  await next.initialize();
  expect(fresh.getSnapshot().settings.masterVolume).toBe(23);
  expect(fresh.input.getSnapshot().bindings.throttle).toBe("ArrowUp");
  await next.create(a,"Alpha");
  expect(fresh.getSnapshot().player?.credits).toBe(15000);
  expect(fresh.getSnapshot().settings.masterVolume).toBe(23);
 });
 it("restores only preferred existing identity or the sole profile if configured",async()=>{
  const {session,repo}=setup();
  await session.create(a,"Alpha");
  const one=createGameRuntime();
  await createProfileSession(one,repo,()=>new Date(),{guest:true,selectSingle:true}).initialize();
  expect(one.getSnapshot().player?.id).toBe(a);
  await session.create(b,"Beta");
  const preferred=createGameRuntime();
  await createProfileSession(preferred,repo,()=>new Date(),{guest:true,selectSingle:true,preferredId:()=>b}).initialize();
  expect(preferred.getSnapshot().player?.id).toBe(b);
  const unknown=createGameRuntime();
  await createProfileSession(unknown,repo,()=>new Date(),{guest:true,selectSingle:true,preferredId:()=>"missing"}).initialize();
  expect(unknown.getSnapshot().player).toBeNull();
 });
});

describe("F14 explicit backup import on a new browser",()=>{
 it("imports an absent named identity from guest without minting new credits or losing its ledger",async()=>{
  const {session,repo}=setup();await session.create(a,"Alpha");
  await session.transact({id:"buy",kind:"vehiclePurchase",reference:"kairo-d300-ec-2026",amount:9000});
  const exported=session.exportCurrent();
  const fresh=setup(),recovery=createProfileSession(fresh.game,fresh.repo,()=>new Date(),{guest:true});
  await recovery.initialize();await recovery.restore(exported);
  expect(fresh.game.getSnapshot().player).toEqual(exported.progress.player);
  expect((await fresh.repo.get(a))?.current.progress.player?.credits).toBe(6000);
  expect(await recovery.transact({id:"buy",kind:"vehiclePurchase",reference:"kairo-d300-ec-2026",amount:9000})).toMatchObject({after:6000});
  const guest=createProfileSession(createGameRuntime(),fresh.repo,()=>new Date(),{guest:true});
  await guest.initialize();
  await expect(guest.restore(exported)).rejects.toThrow("Profile already exists");
  expect((await repo.get(a))?.current.progress.player?.credits).toBe(6000);
 });
 it("never imports a different identity over an active profile",async()=>{
  const {game,session}=setup();await session.create(a,"Alpha");
  const other=setup();await other.session.create(b,"Beta");
  const before=makeSave(game.getProgress());
  await expect(session.restore(other.session.exportCurrent())).rejects.toThrow("another profile");
  expect(game.getProgress()).toEqual(before.progress);
 });
});

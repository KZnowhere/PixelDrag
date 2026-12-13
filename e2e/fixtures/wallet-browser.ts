// Bundled only by Playwright. Never imported by the application or published as a route.
import {createProfileRepository} from "../../src/game/application/profiles/repository";
import {createLocalStorageSaveProvider} from "../../src/game/infrastructure/save/localStorageSaveProvider";
import {createPlayerProfile} from "../../src/game/domain/player";
import {makeSave} from "../../src/game/application/save/schema";
import {defaultSettings} from "../../src/game/application/settings";
import {defaultBindings} from "../../src/game/application/input/bindings";
import type {TransactionRequest} from "../../src/game/domain/economy/ledger";
const repo=createProfileRepository(createLocalStorageSaveProvider());
const id="123e4567-e89b-42d3-a456-426614174000";
const api={create:async()=>repo.create(0,makeSave({player:createPlayerProfile(id,"Browser Racer"),settings:defaultSettings,bindings:defaultBindings})),
 read:()=>repo.read(),transact:async(revision:number,request:TransactionRequest)=>{
  try{const result=await repo.transact(revision,id,request);return {ok:true as const,receipt:result.receipt,replayed:result.replayed};}
  catch(e){return {ok:false as const,error:e instanceof Error?e.message:String(e)};}
 }};
declare global {interface Window{walletTest:typeof api}}
window.walletTest=api;

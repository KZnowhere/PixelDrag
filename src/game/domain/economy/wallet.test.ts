import {describe,it,expect} from "vitest";
import {credit,debit,canAfford,validateBalance,changeBalance,InsufficientCreditsError,STARTING_CREDITS} from "./wallet";
import {createPlayerProfile} from "../player";
import {parseSave,makeSave} from "../../application/save/schema";
import {defaultBindings} from "../../application/input/bindings";
import {defaultSettings} from "../../application/settings";
describe("E01 integer credit wallet",()=>{
 it("initializes only new profiles with 15000, preserves old balance on save load",()=>{
  const p=createPlayerProfile("123e4567-e89b-42d3-a456-426614174000","Driver");
  expect(STARTING_CREDITS).toBe(15000);expect(p.credits).toBe(15000);
  const doc=makeSave({player:{...p,credits:4321},bindings:defaultBindings,settings:defaultSettings});
  expect(parseSave(doc).progress.player?.credits).toBe(4321);
 });
 it("returns immutable debit/credit receipts and allows exact spending",()=>{
  expect(credit(100,25)).toEqual({direction:"credit",amount:25,before:100,after:125});
  const receipt=debit(100,100);expect(receipt.after).toBe(0);expect(Object.isFrozen(receipt)).toBe(true);
  expect(canAfford(100,100)).toBe(true);expect(canAfford(100,101)).toBe(false);
  expect(()=>debit(100,101)).toThrow(InsufficientCreditsError);
 });
 it.each([0,-1,0.1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])("rejects invalid amount %s",amount=>{
  expect(()=>credit(100,amount)).toThrow(RangeError);expect(()=>debit(100,amount)).toThrow(RangeError);
  expect(()=>canAfford(100,amount)).toThrow(RangeError);
 });
 it("rejects invalid balances, overflow and direction",()=>{
  for(const n of [-1,1.5,NaN,Infinity])expect(()=>validateBalance(n)).toThrow(RangeError);
  expect(()=>credit(Number.MAX_SAFE_INTEGER,1)).toThrow(RangeError);
  expect(()=>changeBalance(100,"fake" as "credit",1)).toThrow(RangeError);
 });
});

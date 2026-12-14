import { describe, it, expect } from "vitest";
import type { RaceRecord } from "../progression";
import { receiptForRun, payoutBreakdown, resultTitle } from "./resultReceipt";
const prior: RaceRecord = {id:"prior",vehicleId:"prototype-rwd",trackId:"professional",distanceId:"quarter",
  completedAt:"2026-01-01T00:00:00.000Z",rtMs:100,etMs:8000,trapMps:65,xp:50,reward:700,prize:100,bonus:100};
const current = {...prior,id:"current",reward:0,xp:15,prize:0,bonus:0};
describe("FL05 read-only result projection",()=>{
  it("selects only the exact record for the active profile, even with identical timing",()=>{
    expect(receiptForRun({playerId:"p",recordId:"current"},"p",[prior,current])).toBe(current);
    expect(receiptForRun({playerId:"p",recordId:"missing"},"p",[prior])).toBeUndefined();
    expect(receiptForRun({playerId:"p",recordId:"prior"},"other",[prior])).toBeUndefined();
    expect(receiptForRun(null,"p",[prior])).toBeUndefined();
  });
  it("shows actual credited totals, components and XP without recomputing awards",()=>{
    expect(payoutBreakdown(prior)).toEqual({credited:700,prize:100,bonus:100,xp:50,unpaid:false,base:500});
    expect(payoutBreakdown(current)).toMatchObject({credited:0,xp:15,base:0});
    expect(payoutBreakdown({...prior,reward:0,unpaid:true})).toMatchObject({credited:0,unpaid:true,base:null});
    expect(payoutBreakdown(undefined)).toBeNull();
    expect(payoutBreakdown({...prior,xp:undefined})).toBeNull();
  });
  it("does not confuse a time trial, pending opponent or no-contest with a victory",()=>{
    expect(resultTitle(null,false)).toBe("Time trial");expect(resultTitle(null,true)).toBe("Awaiting rival");
    expect(resultTitle("player",true)).toBe("Victory");expect(resultTitle("opponent",true)).toBe("Defeat");
    expect(resultTitle("tie",true)).toBe("Tie");expect(resultTitle("noContest",true)).toBe("No contest");
  });
});

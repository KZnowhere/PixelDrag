import {changeBalance,validateBalance,validateAmount,type WalletDirection} from "./wallet";

const directions={vehiclePurchase:"debit",vehicleSale:"credit",partPurchase:"debit",partSale:"credit",raceReward:"credit",service:"debit"} as const;
export type TransactionKind=keyof typeof directions;
export interface TransactionRequest {
 readonly id:string;readonly kind:TransactionKind;readonly reference:string;readonly amount:number;
}
export interface TransactionReceipt extends TransactionRequest {
 readonly direction:WalletDirection;readonly before:number;readonly after:number;readonly committedAt:string;
}
export interface WalletLedger {
 readonly version:1;readonly openingBalance:number;readonly entries:readonly TransactionReceipt[];
}
export const MAX_LEDGER_ENTRIES=2000;
const object=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw new Error("Invalid wallet object");return v as Record<string,unknown>;};
const identifier=(v:unknown):string=>{if(typeof v!=="string"||!/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,119}$/.test(v))throw new Error("Invalid transaction identity");return v;};
const timestamp=(v:unknown):string=>{if(typeof v!=="string"||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)throw new Error("Invalid transaction timestamp");return v;};
export function parseTransactionRequest(value:unknown):TransactionRequest{
 const r=object(value);
 if(typeof r.kind!=="string"||!Object.prototype.hasOwnProperty.call(directions,r.kind))throw new Error("Invalid transaction kind");
 return Object.freeze({id:identifier(r.id),kind:r.kind as TransactionKind,reference:identifier(r.reference),amount:validateAmount(r.amount)});
}
export function parseWalletLedger(value:unknown,balance:number):WalletLedger|undefined{
 validateBalance(balance);
 if(value===undefined)return undefined;
 const raw=object(value);
 if(raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length===0||raw.entries.length>MAX_LEDGER_ENTRIES)throw new Error("Invalid wallet ledger");
 const openingBalance=validateBalance(raw.openingBalance),ids=new Set<string>(),rewards=new Set<string>();
 let running=openingBalance;
 const entries=Array.from(raw.entries,item=>{
  const r=object(item),request=parseTransactionRequest(r);
  if(ids.has(request.id))throw new Error("Duplicate transaction ID");
  ids.add(request.id);
  if(request.kind==="raceReward"){
   if(rewards.has(request.reference))throw new Error("Duplicate race reward");
   rewards.add(request.reference);
  }
  const delta=changeBalance(running,directions[request.kind],request.amount);
  if(r.direction!==delta.direction||r.before!==delta.before||r.after!==delta.after)throw new Error("Broken wallet ledger chain");
  running=delta.after;
  return Object.freeze({...request,direction:delta.direction,before:delta.before,after:delta.after,committedAt:timestamp(r.committedAt)});
 });
 if(running!==balance)throw new Error("Wallet balance does not match ledger");
 return Object.freeze({version:1,openingBalance,entries:Object.freeze(entries)});
}
export function planTransaction(balance:number,existing:WalletLedger|undefined,value:TransactionRequest,committedAt:string){
 const ledger=parseWalletLedger(existing,balance),request=parseTransactionRequest(value);
 const prior=ledger?.entries.find(e=>e.id===request.id);
 if(prior){
  if(prior.kind!==request.kind||prior.reference!==request.reference||prior.amount!==request.amount)throw new Error("Transaction ID reused with different payload");
  return Object.freeze({balance,ledger:ledger!,receipt:prior,replayed:true});
 }
 if(request.kind==="raceReward"&&ledger?.entries.some(e=>e.kind==="raceReward"&&e.reference===request.reference))throw new Error("Race reward already recorded");
 if((ledger?.entries.length??0)>=MAX_LEDGER_ENTRIES)throw new Error("Wallet ledger capacity reached; no transaction applied");
 const delta=changeBalance(balance,directions[request.kind],request.amount);
 const receipt:TransactionReceipt=Object.freeze({...request,direction:delta.direction,before:delta.before,after:delta.after,committedAt:timestamp(committedAt)});
 const next:WalletLedger=Object.freeze({version:1,openingBalance:ledger?.openingBalance??balance,entries:Object.freeze([...(ledger?.entries??[]),receipt])});
 return Object.freeze({balance:delta.after,ledger:next,receipt,replayed:false});
}
/** Ordinary progress saves and old backup imports may not roll back or invent a wallet change. */
export function sameWallet(a:{credits:number;ledger?:WalletLedger},b:{credits:number;ledger?:WalletLedger}):boolean{
 return a.credits===b.credits&&JSON.stringify(a.ledger)===JSON.stringify(b.ledger);
}

/** Integer in-game credits only. No real currency or external payments. */
export const STARTING_CREDITS=15_000;
export type WalletDirection="credit"|"debit";
export class InsufficientCreditsError extends Error{
  constructor(){super("Insufficient credits");this.name="InsufficientCreditsError";}
}
export function validateBalance(value:unknown):number{
  if(typeof value!=="number"||!Number.isSafeInteger(value)||value<0)throw new RangeError("Invalid credit balance");
  return value;
}
export function validateAmount(value:unknown):number{
  const amount=validateBalance(value);
  if(amount===0)throw new RangeError("Amount must be positive");
  return amount;
}
export function canAfford(balance:number,amount:number):boolean{
  return validateBalance(balance)>=validateAmount(amount);
}
export function changeBalance(balance:number,direction:WalletDirection,amount:number){
  const before=validateBalance(balance),quantity=validateAmount(amount);
  if(direction!=="credit"&&direction!=="debit")throw new RangeError("Invalid wallet direction");
  if(direction==="debit"&&before<quantity)throw new InsufficientCreditsError();
  const after=validateBalance(direction==="credit"?before+quantity:before-quantity);
  return Object.freeze({direction,amount:quantity,before,after});
}
export const credit=(balance:number,amount:number)=>changeBalance(balance,"credit",amount);
export const debit=(balance:number,amount:number)=>changeBalance(balance,"debit",amount);

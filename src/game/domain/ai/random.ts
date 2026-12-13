/** Explicit, serializable unsigned 32-bit PRNG state (Mulberry32).
 * One draw per decision tick; no wall time or Math.random dependency. */
export function validateDriverSeed(seed:number):number {
  if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError("Invalid AI seed");
  return seed;
}
export function nextDriverRandom(seed:number):Readonly<{seed:number;value:number}> {
  const next=(validateDriverSeed(seed)+0x6d2b79f5)>>>0;
  let n=next;
  n=Math.imul(n^(n>>>15),n|1);
  n^=n+Math.imul(n^(n>>>7),n|61);
  return Object.freeze({seed:next,value:((n^(n>>>14))>>>0)/4294967296});
}

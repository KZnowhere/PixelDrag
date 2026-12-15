/** Historical save identifiers only. No chassis, rendering, pricing, or physics data.
 * These IDs are reserved and must never be reintroduced as active vehicle packages. */
export const retiredPrototypeIds = Object.freeze([
  "prototype-rwd", "prototype-fwd", "prototype-awd-diesel", "vector-saloon",
  "arc-sport", "iron-eight", "flare-gt", "apex-r", "mesa-pickup", "foundry-68", "rail-special",
] as const);
const retired = new Set<string>(retiredPrototypeIds);
export function isRetiredPrototypeId(id: string): boolean {
  return retired.has(id);
}

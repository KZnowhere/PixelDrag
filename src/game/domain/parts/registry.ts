import { bodyClassification, bodyItem, bodyParts, bodySlot, type BodyId } from "../body/catalog";
import { wheelCatalog, wheelClassification, wheelSlot, type WheelId } from "./wheels";

/** Classification metadata only. Existing store definitions and fitment remain authoritative. */
export type PartKind = "COSMETIC" | "MECHANICAL" | "FUNCTIONAL";
const functionalBindings = ["wheel-appearance", "rear-or-paired-compound", "front-compound", "exhaust-appearance"] as const;
type FunctionalBinding = (typeof functionalBindings)[number];
export type VisualBinding = FunctionalBinding | typeof wheelClassification.visual | typeof bodyClassification.visual;
export interface PartSource {
  readonly id: string;
  readonly slot: string;
  readonly name: string;
  readonly price: number;
  readonly stat: string;
}
export type Classification =
  | { readonly kind: "COSMETIC"; readonly visual: "exhaust-appearance" }
  | typeof bodyClassification
  | typeof wheelClassification
  | { readonly kind: "MECHANICAL" }
  | { readonly kind: "FUNCTIONAL"; readonly visual: FunctionalBinding };

export type ClassifiedPart<P extends PartSource = PartSource> = Readonly<P & Classification>;

/** Exhaustive baseline: additions must be classified deliberately, never default to mechanical. */
export const classifications = {
  "sport": { kind: "FUNCTIONAL", visual: "rear-or-paired-compound" },
  "radial": { kind: "FUNCTIONAL", visual: "rear-or-paired-compound" },
  "slick": { kind: "FUNCTIONAL", visual: "rear-or-paired-compound" },
  "rally": { kind: "MECHANICAL" },
  "circuit": { kind: "MECHANICAL" },
  "gold": { kind: "FUNCTIONAL", visual: "wheel-appearance" },
  "snow": { kind: "FUNCTIONAL", visual: "wheel-appearance" },
  "rose": { kind: "FUNCTIONAL", visual: "wheel-appearance" },
  "titanium": { kind: "COSMETIC", visual: "exhaust-appearance" },
  "bore": { kind: "MECHANICAL" },
  "alloy": { kind: "MECHANICAL" },
  "rods": { kind: "MECHANICAL" },
  "crank": { kind: "MECHANICAL" },
  "cam": { kind: "MECHANICAL" },
  "port": { kind: "MECHANICAL" },
  "valve": { kind: "MECHANICAL" },
  "turbo": { kind: "MECHANICAL" },
  "blower": { kind: "MECHANICAL" },
  "cooler": { kind: "MECHANICAL" },
  "jets": { kind: "MECHANICAL" },
  "pump": { kind: "MECHANICAL" },
  "ecu": { kind: "MECHANICAL" },
  "header": { kind: "FUNCTIONAL", visual: "exhaust-appearance" },
  "rad": { kind: "MECHANICAL" },
  "clutch": { kind: "MECHANICAL" },
  "stall": { kind: "MECHANICAL" },
  "lsd": { kind: "MECHANICAL" },
  "shaft": { kind: "MECHANICAL" },
  "axles": { kind: "MECHANICAL" },
  "case": { kind: "MECHANICAL" },
  "discs": { kind: "MECHANICAL" },
  "strip": { kind: "MECHANICAL" },
  "n2o": { kind: "MECHANICAL" },
  "lock": { kind: "MECHANICAL" },
  "trans": { kind: "MECHANICAL" },
  "kd-vgt": { kind: "MECHANICAL" },
  "kd-big": { kind: "MECHANICAL" },
  "kd-compound": { kind: "MECHANICAL" },
  "kd-fuel": { kind: "MECHANICAL" },
  "kd-rail": { kind: "MECHANICAL" },
  "kd-pump": { kind: "MECHANICAL" },
  "kd-ice": { kind: "MECHANICAL" },
  "kd-inlet": { kind: "MECHANICAL" },
  "kd-clutch": { kind: "MECHANICAL" },
  "kd-leaf": { kind: "MECHANICAL" },
  "front-sport": { kind: "FUNCTIONAL", visual: "front-compound" },
  "front-radial": { kind: "FUNCTIONAL", visual: "front-compound" },
  ...Object.fromEntries(bodyParts.map(v => [v.id, bodyClassification])) as Record<BodyId, typeof bodyClassification>,
  ...Object.fromEntries(wheelCatalog.map(w => [w.id, wheelClassification])) as Record<WheelId, typeof wheelClassification>,
} as const satisfies Readonly<Record<string, Classification>>;

const wheelId = /^wheel_[0-9]{2}$/;
const validId = (id: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || wheelId.test(id);
const nonempty = (s: unknown) => typeof s === "string" && s.trim().length > 0;

/** Strict allowlist at the registry boundary, including inputs arriving from untyped content.
 * No physical modifiers or executable callbacks are accepted as cosmetic metadata.
 * A binding describes a visual role without authorizing a purchase or installation.
 */
export function validateClassification(value: unknown): asserts value is Classification {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid part classification");
  const entry = value as Record<string, unknown>;
  const kind = entry.kind;
  const keys = Object.keys(entry);
  if (kind === "MECHANICAL" && keys.length === 1 && keys[0] === "kind") return;
  if (keys.length === 2 && keys.includes("kind") && keys.includes("visual")) {
    if (kind === "COSMETIC" && (entry.visual === "exhaust-appearance" || entry.visual === bodyClassification.visual || entry.visual === wheelClassification.visual)) return;
    if (kind === "FUNCTIONAL" && functionalBindings.some(binding => binding === entry.visual)) return;
  }
  throw new Error("Invalid part classification or forbidden metadata");
}

export function createPartRegistry<P extends PartSource>(
  sources: readonly P[], metadata: Readonly<Record<string, Classification>>,
) {
  const index = new Map<string, ClassifiedPart<P>>();
  for (const part of sources) {
    if (!validId(part.id) || !nonempty(part.slot) || !nonempty(part.name) ||
        !nonempty(part.stat) || !Number.isSafeInteger(part.price) || part.price < 0)
      throw new Error("Invalid part definition: " + part.id);
    if (index.has(part.id)) throw new Error("Duplicate part ID: " + part.id);
    if (!Object.hasOwn(metadata, part.id)) throw new Error("Unclassified part: " + part.id);
    const classification = metadata[part.id];
    validateClassification(classification);
    const panel = classification.kind === "COSMETIC" && classification.visual === bodyClassification.visual;
    if (part.id.startsWith("kd300-") !== panel || (part.slot === bodySlot) !== panel ||
        (panel && (!part.price || bodyItem(part.id)?.price !== part.price)))
      throw new Error("Invalid body part: " + part.id);
    const rim = classification.kind === "COSMETIC" && classification.visual === wheelClassification.visual;
    if (wheelId.test(part.id) !== rim || (part.slot === wheelSlot) !== rim || (rim && part.price === 0))
      throw new Error("Invalid cosmetic wheel definition: " + part.id);
    // Current store entries have only these five fields. Reject unknown fields rather than
    // leak a physical modifier into the visual-only projection.
    if (Object.keys(part).some(k => !["id", "slot", "name", "price", "stat"].includes(k)))
      throw new Error("Unexpected part definition field: " + part.id);
    index.set(part.id, Object.freeze({ ...part, ...classification }) as ClassifiedPart<P>);
  }
  for (const id of Object.keys(metadata))
    if (!index.has(id)) throw new Error("Classification without part: " + id);
  const all = Object.freeze([...index.values()]);
  const get = (id: string) => {
    const part = index.get(id);
    if (!part) throw new Error("Unknown part: " + id);
    return part;
  };
  const cosmetic = Object.freeze(all.filter(p => p.kind === "COSMETIC"));
  const performance = Object.freeze(all.filter(p => p.kind !== "COSMETIC"));
  return Object.freeze({
    list: () => all,
    has: (id: string) => index.has(id),
    get,
    cosmetic: () => cosmetic,
    performance: () => performance,
    projectInstalled(ids: readonly string[] = []) {
      if (new Set(ids).size !== ids.length) throw new Error("Duplicate installed part");
      const selected = ids.map(get);
      return Object.freeze({
        cosmetic: Object.freeze(selected.filter(p => p.kind === "COSMETIC").map(p => p.id)),
        performance: Object.freeze(selected.filter(p => p.kind !== "COSMETIC").map(p => p.id)),
      });
    },
  });
}

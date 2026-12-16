import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import type { Style } from "../parts/style";
import { bodySlots, factoryBody, option, slots, type BodySetup, type BodySlot, type FittedBody } from "./catalog";

export function parseBody(raw: unknown, vehicle: string): BodySetup {
  if (vehicle !== kairoId || !raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid body equipment");
  for (const [key, code] of Object.entries(raw)) {
    if (!Object.hasOwn(slots, key) || typeof code !== "string") throw Error("Invalid body slot");
    option(key as BodySlot, code);
  }
  return Object.freeze({ ...raw });
}

// Resolve the old indexes at the read boundary. Keep their source intact in saves.
export function legacyBody(s: Style): BodySetup {
  return {
    ...(s.kit === 1 && { frontBumper: "street", rearBumper: "street", skirts: "street", lip: "street" }),
    ...(s.kit === 2 && { frontBumper: "drag", rearBumper: "drag", skirts: "drag", lip: "drag" }),
    ...(s.hood && { hood: "carbon" }),
    ...(s.flares && { frontFender: "riveted", quarter: "riveted" }),
    ...(s.wing && { spoiler: s.wing === 1 ? "gt" : "lip" }),
    ...(s.cover && { cover: "stock" }),
    ...(s.cage && { cage: "street" }),
    ...(s.bar && { bar: "extended" }),
    ...(s.chute && { chute: "single" }),
    ...(s.pipe === 1 && { metal: "titanium" }),
    ...(s.pipe === 2 && { layout: "side" }),
  };
}

type Requirement = { mount: BodySlot; allowed?: readonly string[]; excludes?: readonly string[] };
const valance = { mount: "frontBumper", excludes: ["removed"] } as const;
const loadBox = { mount: "cover", allowed: ["none"] } as const;
export const requirements: Partial<Record<BodySlot, Requirement>> = {
  lip: valance, canards: valance,
  fogs: { mount: "frontBumper", excludes: ["drag", "removed"] },
  pins: { mount: "hood", excludes: ["removed"] },
  vents: { mount: "frontFender", excludes: ["cut"] },
  diffuser: { mount: "rearBumper", excludes: ["removed", "drag"] },
  spoiler: { mount: "tailgate", excludes: ["removed"] },
  steps: { mount: "skirts", allowed: ["none"] },
  cell: loadBox, brace: loadBox, rollBar: loadBox, bed: loadBox,
};
type Blocked = Partial<Record<BodySlot, BodySlot>>;
export type BodyLook = Style & { body?: BodySetup };
export function resolveBody(look: BodyLook) {
  const selected: FittedBody = { ...factoryBody, ...legacyBody(look), ...look.body };
  const visible = { ...selected };
  const blocked: Blocked = {};
  for (const key of bodySlots) {
    const rule = requirements[key];
    if (!rule) continue;
    const code = selected[rule.mount];
    if (rule.excludes?.includes(code) || (rule.allowed && !rule.allowed.includes(code))) {
      blocked[key] = rule.mount;
      // Fog housings come off with the nose even if their saved value is factory.
      Object.assign(visible, { [key]: key === "fogs" ? "removed" : factoryBody[key] });
    }
  }
  return { selected, visible, blocked };
}

export function bodyKey(body?: BodySetup) {
  return body ? bodySlots.filter(k => k !== "calipers" && body[k] !== undefined)
    .map(k => k + "=" + body[k]).join("&") : "";
}

// Editing a free legacy swatch relinquishes only the corresponding overrides.
// The numeric keys are retained for older exports. Paint, tune and rim edits
// never change panel precedence.
const bindings = {
  kit:["frontBumper","rearBumper","lip","skirts"], flares:["frontFender","quarter"],
  hood:["hood"], pipe:["layout","metal"], pipeOverride:["layout","metal"],
  wing:["spoiler"], cover:["cover"], bar:["bar"], chute:["chute"], cage:["cage"],
} as const satisfies Partial<Record<keyof Style, readonly BodySlot[]>>;
export function editLegacy(body: BodySetup, draft:Style) {
  const next={...body};
  for(const [field,keys] of Object.entries(bindings)) {
    if(Object.hasOwn(draft,field)) for(const key of keys) delete next[key];
  }
  return Object.keys(next).length ? next : undefined;
}

// A mixed or newly purchased configuration has no matching legacy swatch.
export function matchingSwatch(field:keyof Style, look:BodyLook, count:number) {
  if(!look.body || !Object.hasOwn(bindings,field)) return undefined;
  const keys=bindings[field as keyof typeof bindings];
  const actual=resolveBody(look).selected;
  for(let i=0;i<count;i++){
    const legacy=resolveBody({[field]:i}).selected;
    if(keys.every(k=>actual[k]===legacy[k])) return i;
  }
  return -1;
}

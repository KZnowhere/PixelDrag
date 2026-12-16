import { bodyItem, bodyParts, bodySlot, option, type BodySlot } from "./body/catalog";
import { editLegacy, resolveBody } from "./body/fitment";
import { dieselParts } from "./vehicles/dieselParts";
import { classifications, createPartRegistry, type Classification } from "./parts/registry";
import { categoryOf, effectiveSlot, inventoryProjection, replaceEquipment } from "./parts/equipment";
import { parseStyle, type Style } from "./parts/style";
import { wheelCatalog, wheelParts, wheelSlot, selectRims, type WheelTarget, type Rim } from "./parts/wheels";
import { kairoId } from "../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { packageVehicleContent, registryForVehicle } from "./vehicles/catalog";
import { playableCatalog } from "./vehicles/availability";
import { isRetiredPrototypeId } from "./vehicles/retiredIds";
import type { OwnedVehicle, PlayerProgression } from "./progression";
import type { ChassisDefinition } from "./vehicles/definitions";

export function price(v: ChassisDefinition) {
  const pkg = packageVehicleContent.getPackage(v.id);
  if (!pkg) throw new Error("Vehicle has no authored content price: " + v.id);
  return pkg.priceCredits;
}
/** Original single-slot items. Independent axle selections live on the owned vehicle. */
export const parts = [
  { id: "sport", slot: "Tires", name: "Sport", price: 360, stat: "1.09 μ" },
  { id: "radial", slot: "Tires", name: "Drag radial", price: 700, stat: "1.35 μ" },
  { id: "slick", slot: "Tires", name: "Drag slick", price: 940, stat: "1.53 μ" },
  { id: "rally", slot: "Springs", name: "Street coil", price: 450, stat: "70 kN/m" },
  { id: "circuit", slot: "Springs", name: "Race coil", price: 820, stat: "85 kN/m" },
  { id: "gold", slot: "Wheels", name: "Gold mesh", price: 290, stat: "8 spoke" },
  { id: "snow", slot: "Wheels", name: "Ice forged", price: 360, stat: "5 spoke" },
  { id: "rose", slot: "Wheels", name: "Rose dish", price: 320, stat: "4 spoke" },
  { id: "titanium", slot: "Exhaust", name: "Burnt tip", price: 250, stat: "Titanium" },
  { id: "bore", slot: "Block", name: "Big bore block", price: 1650, stat: "+6% swept volume" },
  { id: "alloy", slot: "Pistons", name: "Alloy pistons", price: 480, stat: "−8% inertia" },
  { id: "rods", slot: "Rods", name: "Titanium rods", price: 640, stat: "−5% inertia" },
  { id: "crank", slot: "Crank", name: "Light crank", price: 720, stat: "−12% inertia" },
  { id: "cam", slot: "Cam", name: "Long duration cam", price: 590, stat: "High RPM flow" },
  { id: "port", slot: "Head", name: "Ported head", price: 840, stat: "+4% flow" },
  { id: "valve", slot: "Valves", name: "Roller followers", price: 340, stat: "−15% friction" },
  { id: "turbo", slot: "Induction", name: "Quick spool turbo", price: 1450, stat: "Earlier boost" },
  { id: "blower", slot: "Induction", name: "Belt blower", price: 1570, stat: "45 kPa" },
  { id: "cooler", slot: "Charge", name: "Intercooler", price: 600, stat: "Denser charge" },
  { id: "jets", slot: "Fuel", name: "Fast injectors", price: 390, stat: "−20% lag" },
  { id: "pump", slot: "Pump", name: "High flow pump", price: 490, stat: "High RPM fuel" },
  { id: "ecu", slot: "ECU", name: "Sport ECU", price: 670, stat: "−18% lag" },
  { id: "header", slot: "Exhaust", name: "Equal length header", price: 530, stat: "Midrange flow" },
  { id: "rad", slot: "Cooling", name: "Race radiator", price: 600, stat: "Faster cooling" },
  { id: "clutch", slot: "Clutch", name: "Twin plate", price: 800, stat: "−18% shift time" },
  { id: "stall", slot: "Converter", name: "High stall converter", price: 850, stat: "+0.25 stall" },
  { id: "lsd", slot: "Differential", name: "Torque bias kit", price: 710, stat: "Limited slip" },
  { id: "shaft", slot: "Shaft", name: "Carbon driveshaft", price: 590, stat: "−18% inertia" },
  { id: "axles", slot: "Axles", name: "Race half shafts", price: 650, stat: "+20% capacity" },
  { id: "case", slot: "Transfer", name: "Low loss transfer", price: 820, stat: "+3% efficiency" },
  { id: "discs", slot: "Brakes", name: "Track brakes", price: 710, stat: "8200 Nm" },
  { id: "strip", slot: "Mass", name: "Interior strip", price: 500, stat: "−45 kg" },
  { id: "n2o", slot: "Nitrous", name: "Wet nitrous kit", price: 1250, stat: "4 s charge" },
  { id: "lock", slot: "Launch", name: "Line lock", price: 300, stat: "Front hold" },
  { id: "trans", slot: "Launch", name: "Transbrake", price: 760, stat: "Stage hold" },
  ...dieselParts,
] as const;
export type Part = (typeof parts)[number];
// Both types share a single source for pricing and transactions.
export const catalogParts = [...parts, ...wheelParts, ...bodyParts] as const;
type CatalogPart = (typeof catalogParts)[number];
export const partRegistry = createPartRegistry(catalogParts,
  classifications satisfies Record<CatalogPart["id"], Classification>);
export function compatible(v: ChassisDefinition, item: Part, car?: OwnedVehicle) {
  const catalog = registryForVehicle(v.id);
  const { engine, transmission, drive } = catalog.resolveConfiguration(
    car?.configuration ?? catalog.stockConfiguration(v.id),
  );
  const auto = transmission.kind === "automatic" || transmission.kind === "drag-automatic";
  switch (item.id) {
    case "kd-vgt":
    case "kd-big":
    case "kd-compound":
    case "kd-fuel":
    case "kd-rail":
    case "kd-pump":
    case "kd-ice":
    case "kd-inlet":
      return engine.injectionMg !== undefined;
    case "kd-clutch":
      return transmission.id === "kd6-manual";
    case "kd-leaf":
      return v.bodyStyle === "pickup" && v.suspension !== undefined;
    case "front-sport":
    case "front-radial":
      return !!v.splitTires;
    case "slick":
      return v.bodyStyle !== "pickup" || !!v.splitTires;
    case "lock":
      return drive.layout === "RWD";
    case "trans":
    case "stall":
      return auto;
    case "clutch":
      return !auto;
    case "case":
      return drive.layout === "AWD";
    case "shaft":
      return drive.layout !== "FWD";
    case "turbo":
    case "cooler":
      return engine.maxBoostPa > 0;
    case "blower":
      return !engine.maxBoostPa && engine.fuel === "petrol";
    case "n2o":
      return engine.fuel === "petrol";
    default:
      return true;
  }
}
export type EquipmentSlot = CatalogPart["slot"] | "Exhaust tip";
export const equipmentSlot = (item: CatalogPart): EquipmentSlot => effectiveSlot(partRegistry.get(item.id)) as EquipmentSlot;
export const installed = (car: OwnedVehicle | undefined, slot: EquipmentSlot) =>
  catalogParts.find(item => equipmentSlot(item) === slot && car?.installed?.includes(item.id));
export const installedFor = (car: OwnedVehicle | undefined, item: CatalogPart) =>
  item.slot === wheelSlot && (car?.rims?.front?.id === item.id || car?.rims?.rear?.id === item.id)
    ? item : installed(car, equipmentSlot(item));
export const partCategory = (item: CatalogPart) => categoryOf(partRegistry.get(item.id));
export const projectInventory = (p: PlayerProgression) => inventoryProjection(p.parts, id =>
  partRegistry.has(id) ? categoryOf(partRegistry.get(id)) : "unknown");
const slotForId = (id: string) => effectiveSlot(partRegistry.get(id));
export const appearance = (car?: OwnedVehicle) => {
  const wheel = installed(car, "Wheels"),
    tire = installed(car, "Tires"),
    front = installed(car, "Front tires");
  const { wheelOverride, pipeOverride, ...style } = car?.style ?? {};
  const header = installed(car, "Exhaust"), tip = installed(car, "Exhaust tip");
  const split = car ? !!registryForVehicle(car.configuration.vehicleId).getVehicle(car.configuration.vehicleId).splitTires : false;
  const compound = tire?.id === "slick" ? 2 : tire?.id === "radial" ? 1 : tire ? 3 : 0;
  const hardwareWheel = wheel ? wheel.id === "gold" ? 1 : wheel.id === "snow" ? 2 : 3 : 0;
  return {
    ...style,
    ...(car?.body && { body: car.body }),
    ...(car?.rims && { rims: car.rims }),
    heightMm: car?.tune?.height ?? 0,
    frontCompound: split ? front?.id === "front-radial" ? 1 : front ? 3 : 0 : compound,
    ...(wheelOverride !== undefined ? { wheel: wheelOverride, wheelHardware: hardwareWheel } : wheel ? { wheel: hardwareWheel } : {}),
    ...(tip ? { pipe: 1 } : pipeOverride !== undefined ? { pipe: pipeOverride } : header ? { pipe: 1 } : {}),
    compound,
  };
};
export function acquire(p: PlayerProgression, id: string, vehicleId: string, availability = playableCatalog) {
  availability.require(vehicleId);
  if (p.vehicles.some((v) => v.configuration.vehicleId === vehicleId)) throw new Error("Already owned");
  return {
    ...p,
    activeVehicleId: id,
    vehicles: [...p.vehicles, { id, configuration: registryForVehicle(vehicleId).stockConfiguration(vehicleId) }],
  };
}
export const quantity = (p: PlayerProgression, item: CatalogPart) =>
  p.parts.filter((t) => t.partId === item.id).reduce((n, t) => n + t.quantity, 0);
export const reserved = (p: PlayerProgression, item: CatalogPart) =>
  item.slot === wheelSlot ? Number(p.vehicles.some(v => installedFor(v,item)?.id === item.id)) :
    p.vehicles.filter((v) => v.installed?.includes(item.id)).length;
/** Profile and vehicle state are derived on demand, never stored on shared definitions. */
export function wheelOptions(p: PlayerProgression, ownedVehicleId = p.activeVehicleId) {
  const car = p.vehicles.find(v => v.id === ownedVehicleId);
  return Object.freeze(wheelCatalog.map(wheel => {
    const owned = quantity(p, wheel) > 0;
    const front = car?.rims?.front?.id === wheel.id, rear = car?.rims?.rear?.id === wheel.id;
    return Object.freeze({ wheel, owned, front, rear, equipped: owned && (front || rear) });
  }));
}
export function stock(p: PlayerProgression, item: CatalogPart, delta: 1 | -1) {
  const canonical = catalogParts.find(t => t.id === item.id);
  if (!canonical || (delta !== 1 && delta !== -1)) throw Error("Invalid part transaction");
  item = canonical;
  if (item.slot === bodySlot) {
    const panel = bodyItem(item.id);
    if (!panel || !p.vehicles.some(v => v.configuration.vehicleId === panel.vehicleId)) throw Error("Select an owned vehicle");
    if (delta < 0) throw Error("Body designs cannot be sold");
    if (quantity(p, item)) throw Error("Body design already owned");
  }
  if (item.slot === wheelSlot) {
    if (delta < 0) throw Error("Wheel designs cannot be sold");
    if (quantity(p, item)) throw Error("Wheel already owned");
  }
  if (quantity(p, item) + delta < reserved(p, item)) throw new Error("No spare parts");
  const prior = p.parts.find(t => t.partId === item.id);
  // Historical saves can have several rows for one part ID. Decrement one
  // positive row only; keep all unrelated IDs and quantities exactly as saved.
  if (delta === 1 && (!Number.isSafeInteger(quantity(p, item) + 1) ||
      (prior && !Number.isSafeInteger(prior.quantity + 1)))) throw Error("Inventory capacity reached");
  let rowId = "shop-" + item.id;
  for (let i = 1; p.parts.some(t=>t.id===rowId); i++) rowId = "shop-" + item.id + "-" + i;
  const updated = prior
    ? p.parts.flatMap(t => t !== prior ? [t] : t.quantity + delta > 0 ? [{...t, quantity:t.quantity+delta}] : [])
    : [...p.parts, { id: rowId, partId: item.id, quantity: 1 }];
  return { ...p, parts: updated };
}
function editableCar(p: PlayerProgression, car: OwnedVehicle, availability = playableCatalog) {
  const current = p.vehicles.find(v => v.id === car.id);
  if (!current || current.configuration.vehicleId !== car.configuration.vehicleId) throw new Error("Select an owned vehicle");
  availability.require(current.configuration.vehicleId);
  if (p.bracket && (p.bracket.owner !== current.id || p.activeVehicleId !== current.id ||
      p.bracket.field.some(o=>!availability.has(o.vehicle)))) throw new Error("Cup build is locked");
  return current;
}
function withoutMetal(car: OwnedVehicle) {
  const body = { ...car.body };
  delete body.metal;
  return Object.keys(body).length ? body : undefined;
}
export function previewEquipment(car: OwnedVehicle, item: Part): OwnedVehicle {
  const canonical = parts.find(t => t.id === item.id);
  if (!canonical) throw new Error("Unknown part");
  item = canonical;
  if (!compatible(registryForVehicle(car.configuration.vehicleId).getVehicle(car.configuration.vehicleId), item, car)) throw new Error("Incompatible part");
  if (car.installed?.includes(item.id)) return { ...car };
  return { ...car, ...(item.id==="titanium" && car.body && { body: withoutMetal(car) }), installed: replaceEquipment(car.installed ?? [], item.id, slotForId) };
}
export function toggle(p: PlayerProgression, car: OwnedVehicle, item: Part, availability = playableCatalog) {
  car = editableCar(p, car, availability);
  // Canonical catalog row, not a caller-supplied price, slot or modifier.
  const canonical = parts.find(t => t.id === item.id);
  if (!canonical) throw new Error("Unknown part");
  item = canonical;
  if (p.bracket && partCategory(item) !== "cosmetic") throw new Error("Cup build is locked");
  const existing = installedFor(car, item);
  const removing = existing?.id === item.id;
  const ids = replaceEquipment(car.installed ?? [], item.id, slotForId, true);
  if (!removing) {
    if (
      !compatible(registryForVehicle(car.configuration.vehicleId).getVehicle(car.configuration.vehicleId), item, car) ||
      quantity(p, item) <= reserved(p, item)
    )
      throw new Error("No compatible spare");
  }
  return {
    ...p,
    activeVehicleId: car.id,
    vehicles: p.vehicles.map((v) =>
      v.id === car.id
        ? {
            ...v,
            installed: ids,
            ...(!removing && item.id==="titanium" && v.body && { body: withoutMetal(v) }),
            tune: partCategory(item) === "cosmetic" ? v.tune : v.tune && Object.fromEntries(Object.entries(v.tune).filter(([k]) =>
              !(k === "spray" && item.id === "n2o" && removing) &&
              !(k === "boost" && item.slot === "Induction" && (item.id.startsWith("kd-") || existing?.id.startsWith("kd-")))
            )),
          }
        : v,
    ),
  };
}
/** An unlock can be used on both axles of any car in this profile. */
export function previewBody(car: OwnedVehicle, id: string): OwnedVehicle {
  const item = bodyItem(id);
  if (!item || item.vehicleId !== car.configuration.vehicleId) throw Error("Invalid body part");
  return { ...car, body: { ...car.body, [item.slot]: item.code } };
}
export function equipBody(p: PlayerProgression, car: OwnedVehicle, id: string, availability = playableCatalog) {
  const current = editableCar(p, car, availability);
  const next = previewBody(current, id);
  const item = bodyItem(id)!;
  if (item.price && !p.parts.some(t => t.partId === id && t.quantity === 1)) throw Error("Unowned body part");
  if (item.state === "fitted" && resolveBody(appearance(next)).blocked[item.slot]) throw Error("Incompatible body mount");
  return { ...p, activeVehicleId: current.id, vehicles: p.vehicles.map(v => v.id === current.id ? next : v) };
}

export function equipRims(p: PlayerProgression, car: OwnedVehicle, target: WheelTarget, selection: Rim | null,
  availability = playableCatalog): PlayerProgression {
  const current = editableCar(p, car, availability);
  const rims = selectRims(current.rims, target, selection);
  assertOwnedRims(p, rims);
  const next = { ...current, rims: Object.keys(rims).length ? rims : undefined };
  return { ...p, activeVehicleId: current.id, vehicles: p.vehicles.map(v => v.id === current.id ? next : v) };
}
function assertOwnedRims(p: PlayerProgression, rims: OwnedVehicle["rims"]) {
  for (const rim of Object.values(rims ?? {})) {
    const item = wheelParts.find(w => w.id === rim.id);
    if (!item || !quantity(p, item)) throw Error("Unowned wheel");
  }
}
/** Free visual choices; explicit override fields do not replace physical hardware. */
export function previewAppearance(car: OwnedVehicle, draft: Style): OwnedVehicle {
  const style = parseStyle({ ...car.style, ...draft }, car.configuration.vehicleId === kairoId);
  return { ...car, style, ...(car.body && { body: editLegacy(car.body, draft) }) };
}
export function applyAppearance(p: PlayerProgression, car: OwnedVehicle, draft: Style, availability = playableCatalog) {
  const current = editableCar(p, car, availability);
  const next = previewAppearance(current, draft);
  return { ...p, activeVehicleId: current.id, vehicles: p.vehicles.map(v => v.id === current.id ? next : v) };
}
/** Reset free trim and unequip cosmetics; retained functional hardware keeps its default visual binding.
 * No sale/refund, no inventory quantity change, no tune or mechanical reset. */
export function restoreFactoryAppearance(p: PlayerProgression, car: OwnedVehicle, availability = playableCatalog) {
  const current = editableCar(p, car, availability);
  const installed = partRegistry.projectInstalled(current.installed).performance;
  const next = { ...current, body: undefined, rims: undefined, ...(current.installed === undefined ? {} : { installed }), style: {} };
  return { ...p, activeVehicleId: current.id, vehicles: p.vehicles.map(v => v.id === current.id ? next : v) };
}
export function validateInstalled(garage: PlayerProgression) {
  const panels = new Set<string>();
  for (const row of garage.parts) {
    const design = bodyItem(row.partId);
    if (!design) continue;
    if (!design.price || row.quantity !== 1 || panels.has(row.partId)) throw Error("Invalid body inventory");
    panels.add(row.partId);
  }
  for (const car of garage.vehicles) {
    assertOwnedRims(garage, car.rims);
    for (const [key, code] of Object.entries(car.body ?? {})) {
      const part = option(key as BodySlot, code);
      if (part.price && !panels.has(part.id)) throw Error("Unowned body part");
    }
    const slots = new Set<string>();
    for (const id of car.installed ?? []) {
      const item = parts.find((t) => t.id === id);
      if (
        !item ||
        slots.has(equipmentSlot(item)) ||
        (!isRetiredPrototypeId(car.configuration.vehicleId) &&
          !compatible(registryForVehicle(car.configuration.vehicleId).getVehicle(car.configuration.vehicleId), item, car))
      )
        throw new Error("Invalid installation");
      slots.add(equipmentSlot(item));
    }
  }
  for (const item of parts)
    if (reserved(garage, item) > quantity(garage, item)) throw new Error("Unowned installed part");
}

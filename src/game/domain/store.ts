import { vehicleRegistry as catalog } from "./vehicles/catalog";
import type { OwnedVehicle, PlayerProgression } from "./progression";
import type { ChassisDefinition } from "./vehicles/definitions";

const prices = {
  coupe: 5200,
  hatchback: 3100,
  sedan: 3600,
  sports: 7000,
  muscle: 6400,
  supercar: 10800,
  hypercar: 13300,
  "diesel-truck": 7100,
  pickup: 4700,
  classic: 4200,
  drag: 9950,
};
export const price = (v: ChassisDefinition) => prices[v.category];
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
] as const;
export type Part = (typeof parts)[number];
export const compatible = (v: ChassisDefinition, item: Part) => !(item.id === "slick" && v.bodyStyle === "pickup");
export const installed = (car: OwnedVehicle | undefined, slot: Part["slot"]) =>
  parts.find((item) => item.slot === slot && car?.installed?.includes(item.id));
export const appearance = (car?: OwnedVehicle) => {
  const wheel = installed(car, "Wheels"),
    tire = installed(car, "Tires");
  return {
    ...car?.style,
    ...(wheel ? { wheel: wheel.id === "gold" ? 1 : wheel.id === "snow" ? 2 : 3 } : {}),
    ...(installed(car, "Exhaust") ? { pipe: 1 } : {}),
    compound: tire?.id === "slick" ? 2 : tire?.id === "radial" ? 1 : 0,
  };
};
export function acquire(p: PlayerProgression, id: string, vehicleId: string) {
  if (p.vehicles.some((v) => v.configuration.vehicleId === vehicleId)) throw new Error("Already owned");
  return {
    ...p,
    activeVehicleId: id,
    vehicles: [...p.vehicles, { id, configuration: catalog.stockConfiguration(vehicleId) }],
  };
}
export const quantity = (p: PlayerProgression, item: Part) =>
  p.parts.filter((t) => t.partId === item.id).reduce((n, t) => n + t.quantity, 0);
export const reserved = (p: PlayerProgression, item: Part) =>
  p.vehicles.filter((v) => v.installed?.includes(item.id)).length;
export function stock(p: PlayerProgression, item: Part, delta: 1 | -1) {
  if (quantity(p, item) + delta < reserved(p, item)) throw new Error("No spare parts");
  const prior = p.parts.find((t) => t.partId === item.id);
  const updated = prior
    ? p.parts.map((t) => (t === prior ? { ...t, quantity: t.quantity + delta } : t)).filter((t) => t.quantity > 0)
    : [...p.parts, { id: "shop-" + item.id, partId: item.id, quantity: 1 }];
  return { ...p, parts: updated };
}
export function toggle(p: PlayerProgression, car: OwnedVehicle, item: Part) {
  const existing = installed(car, item.slot);
  const ids = (car.installed ?? []).filter((id) => id !== existing?.id);
  if (existing !== item) {
    if (
      !compatible(catalog.getVehicle(car.configuration.vehicleId), item) ||
      quantity(p, item) <= reserved(p, item)
    )
      throw new Error("No compatible spare");
    ids.push(item.id);
  }
  return {
    ...p,
    activeVehicleId: car.id,
    vehicles: p.vehicles.map((v) => (v.id === car.id ? { ...v, installed: ids } : v)),
  };
}
export function validateInstalled(garage: PlayerProgression) {
  for (const car of garage.vehicles) {
    const slots = new Set<string>();
    for (const id of car.installed ?? []) {
      const item = parts.find((t) => t.id === id);
      if (!item || slots.has(item.slot) || !compatible(catalog.getVehicle(car.configuration.vehicleId), item))
        throw new Error("Invalid installation");
      slots.add(item.slot);
    }
  }
  for (const item of parts)
    if (reserved(garage, item) > quantity(garage, item)) throw new Error("Unowned installed part");
}

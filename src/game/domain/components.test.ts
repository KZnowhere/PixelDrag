import { conversionPreview } from "./workshop";
import { it, expect } from "vitest";
import { createCatalogAvailability } from "./vehicles/availability";
import { vehicleRegistry as registry } from "./vehicles/catalog";
import { emptyProgression, parseProgression } from "./progression";
import { acquire, compatible, parts, stock, toggle } from "./store";
import { fitted } from "./workshop";
it.each(parts)("validates equipment, removes and resells $name", (item) => {
  const model = registry.getVehicle("kairo-d300-ec-2026");
  const availability = createCatalogAvailability([model.id]);
  const initial = stock(acquire(emptyProgression(), "first", model.id, availability), item, 1);
  const car=initial.vehicles[0];
  const change = item.id==="stall"||item.id==="trans" ? {transmissionId:"kd4-drag"} :
    item.id==="case" ? {layout:"AWD" as const} : {engineId:"petrol-i4-na"};
  const configuration=compatible(model,item)?car.configuration:conversionPreview(car,change).configuration;
  const garage={...initial,vehicles:[{...car,configuration}]};
  expect(compatible(model,item,garage.vehicles[0])).toBe(true);
  const equipped = parseProgression(toggle(garage, garage.vehicles[0], item, availability));
  expect(equipped.vehicles[0].installed).toContain(item.id);
  expect(() => stock(equipped, item, -1)).toThrow();
  if (!["Launch", "Exhaust"].includes(item.slot))
    expect(fitted(model.id, equipped)).not.toEqual(fitted(model.id,garage));
  const removed = toggle(equipped, equipped.vehicles[0], item, availability);
  expect(fitted(model.id, removed)).toEqual(fitted(model.id,garage));
  expect(stock(removed, item, -1).parts).toHaveLength(0);
});
it("refuses a torque converter in a manual", () => {
  const item = parts.find((t) => t.id === "stall")!;
  const p = stock(acquire(emptyProgression(), "first", "kairo-d300-ec-2026"), item, 1);
  expect(() => toggle(p, p.vehicles[0], item)).toThrow();
});

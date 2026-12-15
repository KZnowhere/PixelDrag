import { kd6, kdDrag } from "../../content/components/kd";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { parts, quantity, reserved, stock, toggle, type Part } from "../store";
import { parseProgression, type PlayerProgression } from "../progression";
import { conversionPreview, dyno, fitted, replace, type Style } from "../workshop";
import { calibrate, type Tune } from "../tuning";

interface HistoricalLoadout {
  name: string;
  transmissionId: string;
  items: readonly Part["id"][];
  tune: Tune;
  style: Style;
}

export const historicalLoadouts: readonly HistoricalLoadout[] = [
  {
    name: "Factory Stock", transmissionId: kd6.id, items: [], tune: {}, style: {},
  },
  {
    name: "Street Diesel", transmissionId: kd6.id,
    items: ["kd-vgt", "kd-fuel", "pump", "ecu", "cooler", "rally", "sport", "front-sport", "gold"],
    tune: { height: -28, shift: 3800, tc: 35 },
    style: { paint: 4, finish: 2, kit: 1, cover: 1, pipe: 1 },
  },
  {
    name: "Drag Street", transmissionId: kd6.id,
    items: ["kd-big", "kd-fuel", "kd-pump", "ecu", "cooler", "kd-inlet", "port", "kd-clutch",
      "lsd", "radial", "front-sport", "rose", "rad", "lock", "axles"],
    tune: { height: -35, shift: 3950, tc: 60, gate0: 40, gate1: 75, final: 3.38, damping: 5700 },
    style: { paint: 5, finish: 1, kit: 1, stripe: 2, cover: 1, wing: 2, pipe: 2, flares: 1 },
  },
  {
    name: "Pro Diesel Drag", transmissionId: kdDrag.id,
    items: ["kd-compound", "kd-rail", "kd-pump", "ecu", "kd-ice", "kd-inlet", "rad", "port",
      "cam", "bore", "rods", "alloy", "crank", "valve", "lsd", "shaft", "axles", "kd-leaf",
      "slick", "front-sport", "snow", "strip", "trans", "discs"],
    tune: { height: -40, shift: 4030, tc: 65, gate0: 53, gate1: 85, damping: 6200 },
    style: { paint: 2, finish: 2, kit: 2, hood: 1, cover: 1, flares: 1, bar: 1, chute: 1,
      cage: 1, wing: 1, pipe: 2, stripe: 1 },
  },
];

// Test-only reconstruction of historical loadouts through ordinary individual operations.
// Never imported by production screens or transaction handlers.
export function materializeHistoricalLoadout(p: PlayerProgression, vehicleId: string, recipe: HistoricalLoadout) {
  const old = p.vehicles.find(v => v.id === vehicleId);
  if (!old || old.configuration.vehicleId !== kairoId || p.bracket) throw Error("Invalid fixture");
  const conversion = conversionPreview(old, { transmissionId: recipe.transmissionId, layout: "RWD" });
  let next: PlayerProgression = replace(p, { ...old, configuration: conversion.configuration });
  for (const id of recipe.items) {
    const item = parts.find(t => t.id === id)!;
    if (!item) throw Error("Missing fixture part: " + id);
    if (quantity(next, item) <= reserved(next, item)) next = stock(next, item, 1);
    next = toggle(next, next.vehicles.find(v => v.id === vehicleId)!, item);
  }
  const car = { ...next.vehicles.find(v => v.id === vehicleId)!, tune: recipe.tune, style: recipe.style };
  next = parseProgression(replace(next, car));
  const setup = calibrate(fitted(kairoId, next), car.tune);
  return { next, car, setup, dynoRun: dyno(setup.powertrain.engine, setup.ecu) };
}

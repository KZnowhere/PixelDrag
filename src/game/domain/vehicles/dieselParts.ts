import type { EngineDefinition } from "./definitions";

export const dieselParts = [
  { id: "kd-vgt", slot: "Induction", name: "KD quick vane", price: 1550, stat: "205 kPa" },
  { id: "kd-big", slot: "Induction", name: "KD race turbo", price: 3100, stat: "335 kPa" },
  { id: "kd-compound", slot: "Induction", name: "KD compound", price: 5800, stat: "500 kPa" },
  { id: "kd-fuel", slot: "Fuel", name: "KD injectors", price: 860, stat: "185 mg" },
  { id: "kd-rail", slot: "Fuel", name: "KD race injectors", price: 2600, stat: "315 mg" },
  { id: "kd-pump", slot: "Pump", name: "KD dual pump", price: 1790, stat: "38 g/s" },
  { id: "kd-ice", slot: "Charge", name: "KD water cooler", price: 1700, stat: "Cold charge" },
  { id: "kd-inlet", slot: "Intake", name: "KD plenum", price: 810, stat: "+12% flow" },
  { id: "kd-clutch", slot: "Clutch", name: "KD twin disc", price: 1450, stat: "1,100 Nm" },
  { id: "kd-leaf", slot: "Springs", name: "Traction leaves", price: 950, stat: "56 kN/m" },
  { id: "front-sport", slot: "Front tires", name: "Front sport", price: 210, stat: "1.09 μ" },
  { id: "front-radial", slot: "Front tires", name: "Front radial", price: 420, stat: "1.35 μ" },
] as const;

export function turboSpec(engine: EngineDefinition, ids: readonly string[] = []) {
  if (engine.injectionMg !== undefined) {
    if (ids.includes("kd-compound")) return { induction: "compound-turbo", maxBoostPa: 500000 } as const;
    if (ids.includes("kd-big")) return { induction: "turbocharged", maxBoostPa: 335000 } as const;
    if (ids.includes("kd-vgt")) return { induction: "quick-vane-turbo", maxBoostPa: 205000 } as const;
  }
  return { induction: engine.induction, maxBoostPa: engine.maxBoostPa };
}

// Fuel delivery is limited by both the available dose and total rail flow.
export function dieselHardware(engine: EngineDefinition, ids: readonly string[]) {
  if (engine.injectionMg === undefined) return {};
  const injectionMg = ids.includes("kd-rail") ? 315 : ids.includes("kd-fuel") ? 185 : engine.injectionMg;
  const pumpGramsPerS = ids.includes("kd-pump") ? 38 : ids.includes("pump") ? 19 : engine.pumpGramsPerS;
  return { injectionMg, pumpGramsPerS };
}

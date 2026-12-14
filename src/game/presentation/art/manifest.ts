import { d300 } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { vehicleContent, vehicleRegistry } from "../../domain/vehicles/catalog";
import type { ChassisDefinition } from "../../domain/vehicles/definitions";

export const ppm = 48;
export const silhouettes = {
  // roof onset and end, rake at the rear and front, belt height, nose drop, palette
  coupe: [0.35, 0.54, 0.13, 0.72, 0.37, 8, 0],
  sports: [0.34, 0.51, 0.09, 0.69, 0.39, 10, 3],
  hatchback: [0.13, 0.5, 0.04, 0.72, 0.41, 7, 1],
  sedan: [0.31, 0.57, 0.14, 0.74, 0.4, 5, 4],
  pickup: [0.42, 0.62, 0.41, 0.75, 0.4, 3, 2],
  "diesel-truck": [0.33, 0.61, 0.32, 0.75, 0.36, 3, 1],
  muscle: [0.35, 0.51, 0.12, 0.68, 0.34, 3, 5],
  classic: [0.34, 0.49, 0.17, 0.62, 0.42, 2, 3],
  supercar: [0.34, 0.5, 0.18, 0.76, 0.34, 11, 2],
  hypercar: [0.33, 0.47, 0.11, 0.72, 0.36, 13, 4],
  drag: [0.23, 0.33, 0.16, 0.49, 0.41, 12, 5],
} as const;
export const point = (x: number, y: number) => ({ x: Math.round(x), y: Math.round(y) });
export type Point = ReturnType<typeof point>;
export function makeManifest(v: ChassisDefinition) {
  const pickup = v.visualAssetId === d300.visualAssetId;
  const profile = pickup ? [105/251, 153/251, 96/251, 189/251, 22/81, 12, 1] as const : silhouettes[v.category] ?? silhouettes.coupe;
  const width = Math.round(v.lengthM * ppm),
    height = Math.round(v.heightM * ppm),
    belt = Math.round(height * profile[4]);
  const axle = (offset: number, r: number) => {
    const center = point((v.lengthM - offset) * ppm, height - r * ppm);
    return {
      center,
      radius: Math.round(r * ppm),
      ground: point(center.x, height),
      suspension: point(center.x, center.y - r * ppm),
    };
  };
  const front = axle(v.frontOverhangM, v.frontTireRadiusM),
    rear = axle(v.frontOverhangM + v.wheelbaseM, v.rearTireRadiusM);
  const pivot = point(width / 2, height * 0.64),
    tail = point(5, belt + 6),
    head = point(width - 8, belt + profile[5] + 4);
  const attachments = {
    chassis: pivot,
    paint: pivot,
    window: point(width * profile[0], 1),
    cage: point(width * profile[0], 5),
    hood: point(width * profile[3], belt),
    livery: pivot,
    decal: pivot,
    rearBumper: point(2, height - 12),
    frontBumper: point(width - 2, height - 12),
    spoiler: point(6, belt),
    skirt: point(width / 2, height - 6),
    exhaust: point(1, height - 7),
    wheelieBar: point(0, height - 5),
    headlight: head,
    taillight: tail,
    rearFender: rear.suspension,
    frontFender: front.suspension,
    damage: pivot,
    ...(pickup && {
      window: point(105, 6), cage: point(108, 8), hood: point(193, 24),
      frontBumper: point(248, 59), rearBumper: point(2, 57),
      headlight: point(241, 38), taillight: point(5, 31),
      bed: point(94, 21), spoiler: point(12, 21), exhaust: point(17, 65),
      sideExit: point(87, 67), skirt: point(126, 65), parachute: point(3, 48),
      wheelieBar: point(7, 61), frontTire: front.center, rearTire: rear.center,
      shadow: point(width / 2, height - 1),
    }),
    frontBrake: front.center,
    rearBrake: rear.center,
    frontWheel: front.center,
    rearWheel: rear.center,
  };
  const layers = Object.entries(attachments).map(([name, anchor], order) => {
    const axle = name.startsWith("front") ? front : rear;
    const d = 2 * axle.radius + 1;
    return {
      name,
      anchor,
      order,
      compatible: [v.id],
      ...(/Brake|Wheel|Tire/.test(name) ? { width: d, height: d } : { width, height }),
    };
  });
  return {
    vehicleId: v.id,
    category: v.category,
    pickup,
    // Legacy snapshots keep their historical IDs; new packages have unique per-model keys.
    assetId: vehicleContent.getPackage(v.id)?.visual.assetId ?? "midnight-" + v.category,
    version: 1,
    source: "PixelDrag original procedural art",
    license: "Project artwork, no third-party sprites",
    width,
    height,
    ppm,
    profile,
    belt,
    front,
    rear,
    wheelbaseM: v.wheelbaseM,
    pivot,
    attachments,
    layers,
  };
}
export const manifests = Object.fromEntries(vehicleRegistry.listVehicles().map((v) => [v.id, makeManifest(v)]));
export type Manifest = ReturnType<typeof makeManifest>;

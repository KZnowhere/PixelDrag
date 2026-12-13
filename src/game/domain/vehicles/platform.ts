import type { Drivetrain } from "./definitions";

export const categories = ["hatchback", "sedan", "coupe", "sports", "muscle", "supercar", "hypercar", "pickup", "diesel-truck", "classic", "drag"] as const;
export type VehicleCategory = typeof categories[number];

export interface Platform {
  readonly orientation: "transverse" | "longitudinal";
  readonly mount: "compact" | "sport" | "heavy";
  readonly bayLengthM: number;
  readonly bayWidthM: number;
  readonly bayHeightM: number;
  readonly coolingKw: number;
  readonly layouts: readonly Drivetrain[];
  readonly suspension: "strut" | "double-wishbone" | "live-axle";
  readonly maxFrontWidthMm: number;
  readonly maxRearWidthMm: number;
}

const platforms = {
  compact: { orientation: "transverse", mount: "compact", bayLengthM: .75, bayWidthM: .84, bayHeightM: .68, coolingKw: 85, layouts: ["FWD", "AWD"], suspension: "strut", maxFrontWidthMm: 245, maxRearWidthMm: 225 },
  sport: { orientation: "longitudinal", mount: "sport", bayLengthM: .93, bayWidthM: .9, bayHeightM: .76, coolingKw: 180, layouts: ["RWD", "AWD"], suspension: "double-wishbone", maxFrontWidthMm: 285, maxRearWidthMm: 345 },
  utility: { orientation: "longitudinal", mount: "heavy", bayLengthM: 1.1, bayWidthM: 1, bayHeightM: .95, coolingKw: 210, layouts: ["RWD", "AWD"], suspension: "live-axle", maxFrontWidthMm: 305, maxRearWidthMm: 325 },
  track: { orientation: "longitudinal", mount: "sport", bayLengthM: 1.06, bayWidthM: 1.04, bayHeightM: .82, coolingKw: 390, layouts: ["RWD", "AWD"], suspension: "double-wishbone", maxFrontWidthMm: 305, maxRearWidthMm: 385 },
} as const satisfies Record<string, Platform>;

export type PlatformId = keyof typeof platforms;
for (const platform of Object.values(platforms)) {
  Object.freeze(platform.layouts);
  Object.freeze(platform);
}
export const vehiclePlatforms = Object.freeze(platforms);

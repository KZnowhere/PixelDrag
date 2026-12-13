import { dryStrip, type Road } from "../physics/resistance";

export type TrackId = "professional" | "street" | "airport" | "desert" | "industrial" | "international";
export const DEFAULT_TRACK_ID: TrackId = "professional";
export interface TrackDefinition {
  readonly id: TrackId;
  readonly name: string;
  readonly surface: string;
  readonly road: Road;
  readonly trackTemperatureC: number;
  readonly lanes: number;
  readonly rewardMultiplier: number;
  readonly unlockLevel: number;
}

function track(id: TrackId, name: string, surface: string, road: Road, trackTemperatureC: number): TrackDefinition {
  return Object.freeze({ id, name, surface, road: Object.freeze({ ...road, surfaceC: trackTemperatureC }),
    trackTemperatureC, lanes: 2, rewardMultiplier: 1, unlockLevel: 1 });
}

/** Fictional closed courses; gameplay parameters, not measured venue data.
 * Professional retains the original dry-strip physics exactly. */
export const tracks = Object.freeze([
  track("professional", "Professional Drag Strip", "Prepared asphalt", dryStrip, 20),
  track("street", "Street-style Drag Strip", "Unprepared asphalt", { ...dryStrip, grip: .83, rollingCoefficient: .016 }, 25),
  track("airport", "Airport Runway", "Concrete", { ...dryStrip, grip: .91, rollingCoefficient: .014, airDensityKgM3: 1.19, ambientC: 23 }, 29),
  track("desert", "Desert Runway", "Hot asphalt", { ...dryStrip, grip: .78, rollingCoefficient: .018, airDensityKgM3: 1.09, ambientC: 38 }, 49),
  track("industrial", "Industrial Drag Strip", "Worn concrete", { ...dryStrip, grip: .72, rollingCoefficient: .019, ambientC: 22 }, 27),
  track("international", "International Racing Circuit", "Prepared circuit asphalt", { ...dryStrip, grip: 1.08, rollingCoefficient: .012, airDensityKgM3: 1.17, ambientC: 26 }, 32),
]);
export function resolveTrack(id: TrackId): TrackDefinition {
  const definition = tracks.find(t => t.id === id);
  if (!definition) throw new RangeError("Unknown track");
  return definition;
}

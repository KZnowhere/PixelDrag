import type { VehicleContentPackage } from "../../domain/vehicles/contentPackage";

import { kairoPackage } from "./diesel-truck/kairo-d300-ec-2026";

/** Add one reviewed import per individual vehicle package. No prototype entries here.
 * Registration makes a definition resolvable, not playable. See lifecycle.ts for release records.
 */
export const vehiclePackages: readonly VehicleContentPackage[] = Object.freeze([kairoPackage]);

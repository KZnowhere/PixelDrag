import type { VehicleCatalog } from "../../domain/vehicles/definitions";
import { contentEngines, contentTransmissions } from ".";
import { sharedEngines, sharedTransmissions } from "./shared";

/** Canonical independently reusable mechanical content. No chassis, prototype
 * models or availability flags enter this library. Existing order and IDs are
 * retained for fitment, saves, and deterministic release snapshots. */
export const powertrainLibrary: Readonly<Pick<VehicleCatalog, "engines" | "transmissions">> = Object.freeze({
  engines: Object.freeze([...sharedEngines, ...contentEngines]),
  transmissions: Object.freeze([...sharedTransmissions, ...contentTransmissions]),
});

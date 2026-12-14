import type { EngineDefinition, TransmissionDefinition } from "../../domain/vehicles/definitions";

import { kd30, kd6, kdDrag } from "./kd";

/** Shared additions; existing legacy powertrain IDs stay stable for saves.
 * Register a component once, then reference its ID from any compatible model.
 */
export const contentEngines: readonly EngineDefinition[] = Object.freeze([kd30]);
export const contentTransmissions: readonly TransmissionDefinition[] = Object.freeze([kd6, kdDrag]);

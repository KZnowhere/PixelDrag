import type { EngineDefinition, TransmissionDefinition } from "../../domain/vehicles/definitions";

/** Shared additions; existing legacy powertrain IDs stay stable for saves.
 * Register a component once, then reference its ID from any compatible model.
 */
export const contentEngines: readonly EngineDefinition[] = Object.freeze([]);
export const contentTransmissions: readonly TransmissionDefinition[] = Object.freeze([]);

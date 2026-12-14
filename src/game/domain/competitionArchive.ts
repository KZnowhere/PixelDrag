import { advanceCup } from "./cup";
import type { PlayerProgression } from "./progression";
import { playableCatalog } from "./vehicles/availability";
import { projectVehicleOwnership } from "./vehicles/legacyOwnership";

/** Explicit player decision only. Preserve completed round count in cupHistory.
 * No wallet operation, refund, prize or extra win is produced.
 */
export function closeUnavailableCup(p: PlayerProgression, expectedId: string, availability = playableCatalog) {
  if (!p.bracket || p.bracket.id !== expectedId ||
      !projectVehicleOwnership(p, availability).blockedEvent)
    throw new Error("Unavailable cup no longer matches");
  return advanceCup(p, false);
}

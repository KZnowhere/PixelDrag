import { generateOpponent,type OpponentRequest } from "../../domain/ai/opponents";
import type { TrackId } from "../../domain/racing/tracks";
import type { RaceDistanceId } from "../../domain/racing/distances";
import { createAiParticipant } from "./participant";

/** One ephemeral opponent with a validated build and independent AI01 simulation state.
 * No player profile writes, race clock, or live match integration in AI02. */
export function createOpponent(request:OpponentRequest,trackId:TrackId,distanceId:RaceDistanceId) {
  const definition=generateOpponent(request);
  const participant=createAiParticipant(definition.configuration,trackId,distanceId,definition.driverSeed);
  return Object.freeze({definition,participant});
}

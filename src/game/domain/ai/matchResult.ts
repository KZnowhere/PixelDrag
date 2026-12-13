import type { RaceState } from "../racing/session";
export type MatchOutcome="player"|"opponent"|"tie"|"noContest";
export const isTerminalRace=(r:RaceState)=>r.phase==="finished"||r.phase==="invalid"||r.phase==="aborted";
/** Heads-up rule: first valid finish from the common green wins. Both DNF = no contest.
 * The 1 microsecond tolerance absorbs floating point noise only. */
export function matchOutcome(player:RaceState,opponent:RaceState):MatchOutcome|null {
  if(!isTerminalRace(player)||!isTerminalRace(opponent))return null;
  if(player.phase==="finished"&&opponent.phase==="finished"){
    if(Math.abs(player.start.greenElapsedMs-opponent.start.greenElapsedMs)>1e-6)return "noContest";
    const delta=player.finish.crossingElapsedMs-opponent.finish.crossingElapsedMs;
    return Math.abs(delta)<=.001?"tie":delta<0?"player":"opponent";
  }
  return player.phase==="finished"?"player":opponent.phase==="finished"?"opponent":"noContest";
}

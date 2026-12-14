"use client";
import type { GameState } from "../../application/runtime";
import { isTerminalRace } from "../../domain/ai/matchResult";
import type { TimedRaceFinish } from "../../domain/racing/timing";
import { receiptForRun, payoutBreakdown, resultTitle } from "../../domain/racing/resultReceipt";
import { isPostRaceMotionActive, type PostRaceState } from "../../domain/racing/postRace";
import { ClaimRaceReward } from "../save/SaveProvider";

export const resultTime = (ms: number | null | undefined) => ms == null ? "—" : (ms / 1000).toFixed(3) + " s";
export const resultSpeed = (mps: number | null) => mps === null ? "—" : (mps * 3.6).toFixed(1) + " km/h";
export function RacePayout({state, compact = false}: {state: GameState; compact?: boolean}) {
  const {player, raceReceipt, aiMatch} = state;
  const pending = player?.pendingRace;
  if (pending && pending.pass.id === raceReceipt?.recordId && pending.playerId === raceReceipt.playerId)
    return <div className="result-payout" aria-label="Race reward">
      <strong>Reward ready to claim</strong>
      <ClaimRaceReward raceId={pending.pass.id}/>
    </div>;
  const receipt = receiptForRun(raceReceipt, player?.id ?? null, player?.progression?.raceHistory);
  const payout = payoutBreakdown(receipt);
  if (!payout) return <p className="result-payout-note">{!player && aiMatch?.selection.competitive
    ? "Guest run · no profile rewards"
    : player && aiMatch?.selection.competitive && aiMatch.outcome !== "noContest"
      ? "Reward receipt unavailable"
      : "No credit or XP awards in this mode"}</p>;
  return <div className="result-payout" aria-label="Race reward">
    <strong>{payout.unpaid ? "Wallet full · 0 cr credited" : "+" + payout.credited + " cr credited"} · +{payout.xp} XP</strong>
    {!compact && <dl className="result-awards">
      <div><dt>Base reward</dt><dd>{payout.base === null ? "—" : payout.base + " cr"}</dd></div>
      <div><dt>Event prize</dt><dd>{payout.prize} cr</dd></div>
      <div><dt>Goal bonus</dt><dd>{payout.bonus} cr</dd></div>
    </dl>}
    {payout.unpaid && !compact && <small>Prize and bonus show the calculated awards, not credits added to the wallet.</small>}
    {!compact && <small>Reward recorded in your local profile.</small>}
  </div>;
}
export function FinishMetrics({finish}: {finish: TimedRaceFinish}) {
  const sixty = finish.splits.find(split => split.id === "60ft");
  return <dl className="finish-metrics">
    <div><dt>Elapsed time</dt><dd><output aria-label="Result elapsed time">{resultTime(finish.etMs)}</output></dd></div>
    <div><dt>Reaction</dt><dd>{resultTime(finish.reactionMs)}</dd></div>
    <div><dt>Trap speed</dt><dd>{resultSpeed(finish.trapSpeedMps)}</dd></div>
    <div><dt>60 ft</dt><dd>{resultTime(sixty?.etMs)}</dd></div>
  </dl>;
}
function laneStatus(state:PostRaceState) {
  if(state.phase==="complete")return state.completionReason==="stopped"?"Stopped":state.completionReason==="timeout"?"Runoff timeout":"Interrupted";
  if(state.phase==="deceleration")return "Braking";
  if(state.phase==="idle")return "Not finished";
  return "Coasting";
}
/** Non-modal summary replaces the now-irrelevant driving controls, not the running canvas. */
export function RunSummary({state, onSkip, onCancel}: {state: GameState; onSkip?: () => void; onCancel?: () => void}) {
  const {race, postRace, aiMatch} = state;
  if (!isTerminalRace(race)) return null;
  const finish = race.phase === "finished" ? race.finish : null;
  const awaiting = aiMatch?.phase === "running";
  const rival = aiMatch?.race.phase === "finished" ? aiMatch.race.finish : null;
  return <section className="run-summary" aria-label="Live race results">
    <div className="run-summary-heading">
      <div><small>{awaiting ? "Player timing locked · waiting for rival" : "Official result locked"}</small><h2>{awaiting ? "Awaiting rival" : finish ? resultTitle(aiMatch?.outcome ?? null, !!aiMatch) : aiMatch?.outcome === "opponent" ? "Defeat · DNF" : "Run ended"}</h2></div>
      <span className="run-summary-phase">{aiMatch && !isPostRaceMotionActive(postRace) && isPostRaceMotionActive(aiMatch.postRace)
        ? "Rival runoff" : laneStatus(postRace)}</span>
    </div>
    {finish ? <FinishMetrics finish={finish} /> : <p>Player has no valid finish time.</p>}
    {rival && <small>Rival ET {resultTime(rival.etMs)} · Player {laneStatus(postRace)} · Rival {laneStatus(aiMatch!.postRace)}</small>}
    <div className="run-summary-footer">{awaiting ? <small>No reward until the verdict.</small> : finish ? <RacePayout state={state} compact /> : <small>No reward for this run.</small>}
      {onSkip && <button type="button" onClick={onSkip}>Skip cinematic</button>}
      {awaiting && onCancel && <button type="button" onClick={onCancel}>End match</button>}
    </div>
    <small>Full slip and race actions available when runoff ends in both lanes.</small>
  </section>;
}

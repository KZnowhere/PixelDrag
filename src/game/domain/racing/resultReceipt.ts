import type { RaceRecord } from "../progression";
import type { MatchOutcome } from "../ai/matchResult";

export interface RaceReceiptRef {
  readonly playerId: string;
  readonly recordId: string;
}

/** Never substitute the latest record or match by ET/distance, which can repeat. */
export function receiptForRun(ref: RaceReceiptRef | null, playerId: string | null,
    history: readonly RaceRecord[] | undefined): RaceRecord | undefined {
  return ref && ref.playerId === playerId ? history?.find(record => record.id === ref.recordId) : undefined;
}

export function resultTitle(outcome: MatchOutcome | null, hasOpponent: boolean): string {
  if (!hasOpponent) return "Time trial";
  switch (outcome) {
    case "player": return "Victory";
    case "opponent": return "Defeat";
    case "tie": return "Tie";
    case "noContest": return "No contest";
    default: return "Awaiting rival";
  }
}

/** Read-only projection of the existing settlement record. No award calculation or writes. */
export function payoutBreakdown(receipt: RaceRecord | undefined) {
  if (!receipt || receipt.xp === undefined) return null;
  const credited = receipt.reward ?? 0;
  const prize = receipt.prize ?? 0, bonus = receipt.bonus ?? 0;
  return { credited, prize, bonus, xp: receipt.xp, unpaid: receipt.unpaid === true,
    base: receipt.unpaid ? null : Math.max(0, credited - prize - bonus) };
}

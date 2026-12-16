"use client";
import { Car } from "../art/Car";
import { appearance } from "../../domain/store";
import { active } from "../../domain/workshop";
import { useState } from "react";
import Link from "next/link";
import { Tabs } from "../ui/Pixel";
import { useGameRuntime, useGameState } from "../GameProvider";
import { review } from "../../domain/racing/advice";
import { rivalById, rivals } from "../../domain/career";
import { checkpoints } from "../../domain/racing/timing";
import { TelemetryChart } from "./RaceResults";
import { receiptForRun, resultTitle } from "../../domain/racing/resultReceipt";
import { FinishMetrics, RacePayout, resultSpeed } from "./RunSummary";
const time = (ms: number) => (ms / 1000).toFixed(3) + " s";
const tabs = ["Result", "Splits", "Telemetry", "Review"] as const;
export function Slip({ reset, again, change }: { reset: () => void; again: () => void; change: () => void }) {
  const state = useGameState();
  const { race, aiMatch: m, tree, staging, burnout, player, raceTelemetry, raceReceipt } = state;
  const [tab, set] = useState<(typeof tabs)[number]>("Result");
  const setup = useGameRuntime().getSetup();
  const [shift, chooseShift] = useState(0);
  const finish = race.phase === "finished" ? race.finish : null;
  const [tip, cycle] = useState(0);
  const pending = player?.pendingRace?.pass.id === raceReceipt?.recordId && !!player?.pendingRace;
  const tips =
    finish && raceTelemetry
      ? review(raceTelemetry, finish.etMs, finish.reactionMs, {
          ...setup,
          revLimit: setup.ecu.revLimitRpm,
          topGear: setup.powertrain.transmission.forwardRatios.length,
        })
      : [];
  const status = finish
    ? resultTitle(m?.outcome ?? null, !!m)
    : tree.phase === "red"
      ? "Red light"
      : "Run ended";
  const rival = m?.race.phase === "finished" ? m.race.finish : null;
  const reason =
    tree.reason ?? staging.reason ?? burnout.reason ?? ("reason" in race ? race.reason : "Interrupted");
  const history = player?.progression?.raceHistory.filter(
    (r) => r.distanceId === ("distanceId" in race ? race.distanceId : ""),
  );
  const receipt = finish && m?.selection.competitive
    ? receiptForRun(raceReceipt, player?.id ?? null, player?.progression?.raceHistory) : undefined;
  const beaten = receipt?.rival && receipt.prize ? rivalById(receipt.rival) : undefined;
  const next = beaten && rivals.at(beaten.difficulty);
  const unlock = next
    ? "Unlocked " + next.name
    : beaten
      ? "Career complete"
      : receipt?.won && player?.stats.wins === 3
        ? "Arc RS blueprint unlocked"
        : null;
  const pb =
    race.phase === "finished" && race.distanceId === "quarter"
      ? player?.stats.bestQuarterMileMs
      : history?.length
        ? Math.min(...history.map((r) => r.etMs))
        : null;
  return (
    <main id="main-content" className="game-screen">
      <section className="workspace panel slip" aria-label="Race results" data-pending-reward={pending}>
        <div className="stack">
          <div className="result-title">
            <h2>{status}</h2>
            {state.selectedVehicleId && <div className="body-mini">
              <Car id={state.selectedVehicleId} look={appearance(active(player?.progression,state.selectedVehicleId))}/>
            </div>}
          </div>
          {finish && !pending && <Tabs label="Results" items={tabs} active={tab} select={set} />}
        </div>
        {finish ? (
          tab === "Result" || pending ? (
            <div className="stack">
              <FinishMetrics finish={finish} />
              <p>Finish speed {resultSpeed(finish.finishSpeedMps)} · Total {time(finish.totalMs)}</p>
              {m && <p>Rival {rival ? time(rival.etMs) + " + " + time(rival.reactionMs) : "DNF"}</p>}
              {pb && <p>Personal best · {time(pb)}</p>}
              {unlock && <strong>{unlock}</strong>}
              <RacePayout state={state} />
            </div>
          ) : tab === "Splits" ? (
            <table aria-label="Checkpoint splits">
              <thead>
                <tr>
                  <th>Marker</th>
                  <th>ET</th>
                  <th>km/h</th>
                </tr>
              </thead>
              <tbody>
                {finish.splits.map((sp) => (
                  <tr key={sp.id}>
                    <td>{checkpoints.find((c) => c.id === sp.id)?.label}</td>
                    <td>{time(sp.etMs)}</td>
                    <td>{(sp.crossingSpeedMps * 3.6).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : tab === "Review" && raceTelemetry ? (
            <div className="stack">
              <strong>
                Peak {(raceTelemetry.peakSpeedMps * 3.6).toFixed(1)} km/h · Spin{" "}
                {time(raceTelemetry.wheelspinMs)}
              </strong>
              {tips.length > 1 ? (
                <button onClick={() => cycle((tip + 1) % tips.length)}>
                  {tip + 1}/{tips.length} · {tips[tip]} ›
                </button>
              ) : (
                <small>{tips[0]}</small>
              )}
              {!!raceTelemetry.shifts.length && (
                <select
                  aria-label="Shift events"
                  value={shift}
                  onChange={(e) => chooseShift(+e.target.value)}
                >
                  {raceTelemetry.shifts.map((x, i) => (
                    <option key={i} value={i}>
                      {x.from} → {x.to} · {time(x.etMs)} · {Math.round(x.rpm)} RPM
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : raceTelemetry ? (
            <TelemetryChart samples={raceTelemetry.samples} officialEt={finish.etMs} />
          ) : (
            <p>No data recorded</p>
          )
        ) : (
          <div>
            <h3>{reason}</h3>
            <p>{tree.reactionMs !== null ? time(tree.reactionMs) : "No valid time"}</p>
          </div>
        )}
        {pending ? <p className="muted">Claim the reward before starting another race or changing your build.</p> : <nav className="slip-actions">
          {m?.selection.cupId ? (
            <Link
              href={
                player?.progression?.bracket ? "/garage?tab=events" : "/garage?tab=events&section=history"
              }
              className="button primary"
              onClick={reset}
            >
              {player?.progression?.bracket ? "Bracket" : "Cup results"}
            </Link>
          ) : (
            <>
              <button className="primary" onClick={again}>
                Race again
              </button>
              <button onClick={reset}>Track</button>
              {m?.selection.rival ? (
                <Link href="/garage?tab=events&section=rivals" className="button" onClick={reset}>
                  Career
                </Link>
              ) : (
                <button onClick={change}>Rival</button>
              )}
            </>
          )}
          <Link href="/garage" onClick={reset} className="button">
            Garage
          </Link>
        </nav>}
      </section>
    </main>
  );
}

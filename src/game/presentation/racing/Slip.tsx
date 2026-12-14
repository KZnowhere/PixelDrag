"use client";
import { useState } from "react";
import Link from "next/link";
import { Tabs } from "../ui/Pixel";
import { useGameState } from "../GameProvider";
import { checkpoints } from "../../domain/racing/timing";
import { TelemetryChart } from "./RaceResults";
const time = (ms: number) => (ms / 1000).toFixed(3) + " s";
const tabs = ["Result", "Splits", "Telemetry"] as const;
export function Slip({ reset, again, change }: { reset: () => void; again: () => void; change: () => void }) {
  const { race, aiMatch: m, tree, staging, burnout, player, raceTelemetry } = useGameState();
  const [tab, set] = useState<(typeof tabs)[number]>("Result");
  const finish = race.phase === "finished" ? race.finish : null;
  const status = finish
    ? m?.outcome
      ? ({ player: "Victory", opponent: "Defeat", tie: "Tie", noContest: "No contest" } as const)[m.outcome]
      : "Time trial"
    : tree.phase === "red"
      ? "Red light"
      : "Run ended";
  const rival = m?.race.phase === "finished" ? m.race.finish : null;
  const reason =
    tree.reason ?? staging.reason ?? burnout.reason ?? ("reason" in race ? race.reason : "Interrupted");
  const history = player?.progression?.raceHistory.filter(
    (r) => r.distanceId === ("distanceId" in race ? race.distanceId : ""),
  );
  const pb =
    race.phase === "finished" && race.distanceId === "quarter"
      ? player?.stats.bestQuarterMileMs
      : history?.length
        ? Math.min(...history.map((r) => r.etMs))
        : null;
  return (
    <main id="main-content" className="game-screen">
      <section className="workspace panel slip" aria-label="Race results">
        <div className="stack">
          <h2>{status}</h2>
          {finish && <Tabs label="Results" items={tabs} active={tab} select={set} />}
        </div>
        {finish ? (
          tab === "Result" ? (
            <div className="stack">
              <h3>
                ET {time(finish.etMs)} · RT {time(finish.reactionMs)}
              </h3>
              <p>
                Trap {finish.trapSpeedMps ? (finish.trapSpeedMps * 3.6).toFixed(1) + " km/h" : "—"} · Total{" "}
                {time(finish.totalMs)}
              </p>
              {m && <p>Rival {rival ? time(rival.etMs) + " + " + time(rival.reactionMs) : "DNF"}</p>}
              {pb && <p>Personal best · {time(pb)}</p>}
              <small>No credit, XP or unlock awards in this mode</small>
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
        <nav className="slip-actions">
          <button className="primary" onClick={again}>
            Race again
          </button>
          <button onClick={reset}>Track</button>
          <button onClick={change}>Rival</button>
          <Link href="/garage" className="button">
            Garage
          </Link>
        </nav>
      </section>
    </main>
  );
}

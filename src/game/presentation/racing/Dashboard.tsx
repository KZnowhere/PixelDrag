"use client";
import { useSyncExternalStore } from "react";
import { useGameRuntime, useGameState } from "../GameProvider";
import { racingHud } from "./hudModel";
import { raceDistanceProgress } from "../../domain/racing/distances";
import { compounds } from "../../domain/physics/tire";

function Dial({ value, max, label, red }: { value: number; max: number; label: string; red?: number }) {
  const point = (f: number, r: number) => [
    60 + Math.cos((0.75 + f * 1.5) * Math.PI) * r,
    60 + Math.sin((0.75 + f * 1.5) * Math.PI) * r,
  ];
  const [x, y] = point(Math.min(1, value / max), 42);
  return (
    <svg className="dial" viewBox="0 0 120 112" role="img" aria-label={label + " " + Math.round(value)}>
      <circle cx="60" cy="60" r="49" fill="#091222" stroke="#758ba6" strokeWidth="3" />
      <circle cx="60" cy="60" r="45" fill="none" stroke="#2c4358" />
      {Array.from({ length: 41 }, (_, i) => {
        const [x1, y1] = point(i / 40, 45),
          [x2, y2] = point(i / 40, i % 4 ? 42 : 37),
          [tx, ty] = point(i / 40, 31);
        return (
          <g key={i}>
            <path
              d={`M${x1} ${y1}L${x2} ${y2}`}
              stroke={red && (max * i) / 40 >= red ? "#ff3559" : "#ebf4ff"}
              strokeWidth={i % 4 ? 1 : 2.4}
            />
            {!(i % 8) && (
              <text x={tx} y={ty + 3} fontSize="10">
                {Math.round(((i / 40) * max) / (red ? 1000 : 1))}
              </text>
            )}
          </g>
        );
      })}
      <path d={`M58 63L${x} ${y}L62 57Z`} fill="#ff3559" />
      <circle cx="60" cy="60" r="4" fill="#ff8a60" />
      <rect x="34" y="70" width="52" height="33" fill="#091222" />
      <text x="60" y="86" fontSize="22" fill="#58fff9">
        {Math.round(value)}
      </text>
      <text x="60" y="99" fontSize="13">
        {label}
      </text>
    </svg>
  );
}
export function Dashboard() {
  const r = useGameRuntime(),
    s = useGameState(),
    input = useSyncExternalStore(r.input.subscribe, r.input.getSnapshot, r.input.getSnapshot);
  const h = racingHud(s, input.held),
    { engine } = r.getSetup().powertrain;
  const controls = s.status === "running" ? r.getPedals() : h.pedals;
  return (
    <section aria-label="Racing HUD" className="dash">
      <Dial
        label="RPM"
        value={h.rpm}
        max={Math.ceil(engine.limiterRpm / 1000) * 1000}
        red={Math.min(engine.redlineRpm, r.getSetup().ecu.revLimitRpm)}
      />
      <div className={"gear " + (h.shiftWarning ? "shift" : "")}>
        <small>{h.shiftWarning ? "SHIFT" : h.shifting ? "…" : "GEAR"}</small>
        <b>{h.gear}</b>
        <i>
          {Object.entries(controls).map(([k, v]) => (
            <span key={k} title={k} aria-label={k + " " + Math.round(v * 100) + "%"} data-held={!!v} />
          ))}
        </i>
      </div>
      <Dial label="KM/H" value={h.speedKmh} max={360} />
    </section>
  );
}
export function Ribbon() {
  const s = useGameState(),
    r = useGameRuntime(),
    m = s.aiMatch;
  const h = racingHud(s, r.input.getSnapshot().held);
  const other =
    m && "start" in m.race
      ? raceDistanceProgress(s.raceDistanceId, m.race.start, m.launch.participant.vehicle)
      : 0;
  const heat = s.burnout.phase === "active" || s.burnout.phase === "ready";
  const setup = r.getSetup();
  const axle = setup.powertrain.drive.layout === "FWD" ? "front" : "rear";
  const optimal = compounds[setup[axle === "front" ? "frontTire" : "rearTire"].compound].optimumC;
  return (
    <div className="ribbon">
      <span>{heat ? "TIRES" : Math.ceil(h.remainingM) + " M"}</span>
      {heat ? (
        <div className="heat">
          <i style={{ width: Math.min(100, (s.vehicle[axle].temperatureC / optimal) * 70) + "%" }} />
          <b />
        </div>
      ) : (
        <div className="lane">
          <i style={{ left: (100 * h.progressM) / h.distanceM + "%" }} />
          {m && <b style={{ left: (100 * other) / h.distanceM + "%" }} />}
        </div>
      )}
      <span>{heat ? "Target " + optimal + "°C" : ((h.etMs ?? 0) / 1000).toFixed(3) + " s"}</span>
    </div>
  );
}

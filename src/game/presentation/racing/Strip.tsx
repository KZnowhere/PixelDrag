"use client";
import { playableCatalog } from "../../domain/vehicles/availability";
import { rivals, challenge } from "../../domain/career";
import { rating } from "../../domain/performance";
import { active } from "../../domain/workshop";
import { tirePreparation } from "../../domain/burnout/tirePreparation";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRaceSummary, useGameRuntime } from "../GameProvider";
import { GameHost } from "../GameHost";
import { PlayPreview } from "../navigation/PlayPreview";
import { DrivingControls } from "../input/DrivingControls";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { resolveTrack, tracks, type TrackId } from "../../domain/racing/tracks";
import { raceDistanceLabels, raceDistances, type RaceDistanceId } from "../../domain/racing/distances";
import { difficulties, type DifficultyLevel } from "../../domain/ai/difficulty";
import { archetypes, type ArchetypeId } from "../../domain/ai/archetypes";
import { canReady, stagingPosition } from "../../domain/burnout/staging";
import type { TreeMode } from "../../domain/burnout/tree";
import { isTerminalRace } from "../../domain/ai/matchResult";
import { canPresentPostRaceSlip, isPostRaceMotionActive, isAnyRunoffActive } from "../../domain/racing/postRace";
import { RunSummary } from "./RunSummary";
import type { RaceState } from "../../domain/racing/session";
import { PixelDialog, Tabs, PixelIconButton } from "../ui/Pixel";
import { Slip } from "./Slip";
import { Dashboard, Ribbon } from "./Dashboard";

function Hardware({ label }: { label: string }) {
  const { input } = useGameRuntime();
  const state = useSyncExternalStore(input.subscribe, input.getSnapshot, input.getSnapshot);
  useEffect(() => () => input.release("hardware"), [input, label]);
  return (
    <button
      className="hardware"
      aria-pressed={!!state.auxiliary}
      title="Hold · Shift / L3"
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        input.auxiliary("hardware");
      }}
      onPointerUp={() => input.release("hardware")}
      onPointerCancel={() => input.release("hardware")}
      onLostPointerCapture={() => input.release("hardware")}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.code === "Space" || e.code === "Enter") input.auxiliary("hardware");
      }}
      onKeyUp={() => input.release("hardware")}
      onBlur={() => input.release("hardware")}
    >
      {label}
    </button>
  );
}
export function Strip() {
  const q = useSearchParams();
  const locked = !!useRaceSummary().player?.progression?.bracket;
  if (!locked && q.get("view") === "bench")
    return (
      <main id="main-content" className="bench">
        <div>
          <Link className="button" href="/play">
            Return to race
          </Link>
          <PlayPreview />
        </div>
      </main>
    );
  return <Race quick={q.get("mode") === "quick"} practice={q.get("mode") === "practice"} />;
}
function Race({ quick, practice }: { quick: boolean; practice: boolean }) {
  const s = useRaceSummary(),
    r = useGameRuntime(),
    track = resolveTrack(s.trackId),
    v = vehicleRegistry.getVehicle(s.selectedVehicleId ?? (() => { throw new Error("No selected vehicle"); })());
  const cup = s.player?.progression?.bracket;
  const bossId = useSearchParams().get("boss"),
    boss = cup ? undefined : rivals.find((r) => r.id === bossId);
  const event = cup || boss;
  const [level, setLevel] = useState<number>(
      practice ? 0 : quick ? 1 : (s.aiMatch?.selection.difficulty ?? 0),
    ),
    [kind, setKind] = useState<ArchetypeId | "any" | "class">("any");
  const auto = s.settings.automatic,
    assist = s.settings.stageAssist;
  const [mode, tree] = useState<TreeMode>("sportsman"),
    [section, select] = useState<"Track" | "Rival" | "Drive">("Track");
  const [error, fail] = useState(""),
    [paused, setPause] = useState(false),
    [details, show] = useState(false);
  const { staging: st, burnout: b, tree: t, aiMatch: m } = s;
  const [skippedCinematic, setSkippedCinematic] = useState<RaceState | null>(null);
  const cinematicEnabled = skippedCinematic !== s.race;
  // No driving controls once the player is terminal, even if the rival is
  // still racing or shutting down. A pending verdict is not a final result.
  const liveResults = isTerminalRace(s.race) &&
    (m?.phase === "running" || isAnyRunoffActive(s.postRace,m?.postRace)) && !paused;
  const canSkipCinematic = cinematicEnabled && !s.settings.reducedMotion && s.settings.graphics === "standard";
  const setup = b.phase === "idle" && s.race.phase === "idle";
  const ended =
    m?.phase !== "running" &&
    !isAnyRunoffActive(s.postRace,m?.postRace) &&
    (s.race.phase !== "finished" || canPresentPostRaceSlip(s.postRace)) &&
    (isTerminalRace(s.race) ||
      st.phase === "cancelled" ||
      b.phase === "cancelled" ||
      m?.phase === "cancelled");
  function opponent() {
    if (cup) {
      const o = cup.opponents[cup.round];
      return {
        competitive: true,
        difficulty: o.difficulty,
        fixedVehicle: o.vehicle,
        seed: o.seed,
        cupId: cup.id,
        round: cup.round,
      };
    }
    if (boss) return { ...challenge(s.player?.progression, boss), competitive: true };
    if (!level) return null;
    const difficulty = level as DifficultyLevel;
    if (kind === "class") {
      const rank = rating(v.id, s.player?.progression).rank;
      const pool = playableCatalog.listVehicles().filter((c) => rating(c.id).rank === rank);
      if (!pool.length) throw Error("No released opponent in this class");
      return {
        competitive: !practice,
        difficulty,
        seed: 42,
        fixedVehicle: pool.find((c) => c.id !== v.id)?.id ?? pool[0].id,
      };
    }
    return { competitive: !practice, difficulty, seed: 42, archetype: kind === "any" ? undefined : kind };
  }
  useEffect(
    () => () => {
      r.pause();
      r.setAssists({ automatic: false, stage: false });
    },
    [r],
  );
  useEffect(() => {
    if (!setup || s.status !== "paused" || s.tick || s.player?.pendingRace) return;
    try {
      if (event) {
        r.configureTrack("professional");
        r.configureRaceDistance(boss?.distance ?? "quarter");
      }
      r.configureOpponent(opponent());
      fail("");
    } catch (e) {
      if (!cup) r.configureOpponent(null);
      fail((e as Error).message);
    }
  }, [
    level,
    kind,
    cup,
    boss,
    practice,
    s.player?.id,
    s.player?.pendingRace,
    s.trackId,
    s.raceDistanceId,
    r,
    setup,
    s.status,
    s.tick,
  ]);
  const prepare = () => {
    r.setAssists({ stage: assist, automatic: auto, autoClutch: s.settings.autoClutch || auto });
    r.prepareBurnout();
  };
  const reset = () => {
    setPause(false);
    r.reset();
  };
  const begin = () => {
    r.skipBurnout();
    r.beginStaging();
  };
  const ready = canReady(st, s.vehicle, s.powertrain);
  const armed = ready && (!m || m.ready) && !(level && !m) && !error;
  const run = () => {
    r.armStaging();
    r.startTree(mode, "race");
  };
  const heat = b.phase === "active",
    temp =
      "F " +
      Math.round(s.vehicle.front.temperatureC) +
      "° · R " +
      Math.round(s.vehicle.rear.temperatureC) +
      "°";
  const hardware = active(s.player?.progression, s.selectedVehicleId)?.installed;
  const build = r.getSetup();
  const heatInfo = (["front", "rear"] as const)
    .filter((axle) =>
      axle === "front" ? build.powertrain.drive.frontFraction > 0 : build.powertrain.drive.frontFraction < 1,
    )
    .map((axle) => {
      const info = tirePreparation(axle === "front" ? build.frontTire : build.rearTire, s.vehicle[axle]);
      return (axle === "front" ? "F " : "R ") + info.status + " · " + info.optimumC + "°";
    });
  const rolling =
    Math.abs(s.vehicle.speedMps) > 0.1 ||
    Math.abs(s.vehicle.front.omega) > 0.5 ||
    Math.abs(s.vehicle.rear.omega) > 0.5;
  const progress = stagingPosition(st, s.vehicle.distanceM);
  const status =
    t.phase === "green"
      ? "GO • THROTTLE"
      : t.phase === "countdown"
        ? "WAIT FOR GREEN"
        : t.phase === "launched"
          ? s.race.phase === "finished"
            ? s.postRace.phase === "deceleration" ? "FINISH • BRAKING"
              : s.postRace.phase === "complete" && m?.phase === "running" ? "RIVAL RACING"
              : s.postRace.phase === "complete" && m && isPostRaceMotionActive(m.postRace) ? "RIVAL BRAKING" : "FINISH • COASTING"
            : auto
              ? "AUTO"
              : "MANUAL"
          : ready
            ? armed
              ? "STAGED"
              : "RIVAL STAGING"
            : st.phase === "pre-stage"
              ? "PRE-STAGE"
              : assist
                ? "STAGING"
                : "CREEP 0.64 M";
  const spinning = [s.vehicle.front, s.vehicle.rear].some((a) => a.omega > 4 && a.slip > 0.18);
  const auxiliary =
    hardware?.includes("n2o") && s.race.phase === "racing"
      ? s.powertrain.engine.rpm >= build.spray
        ? "ARMED"
        : build.spray + " RPM"
      : !s.settings.hudDetails
        ? "HUD"
        : spinning
          ? "WHEELSPIN"
          : details
            ? Math.round(s.powertrain.engine.boostPa / 1000) +
              " kPa • RT " +
              (t.reactionMs === null ? "—" : (t.reactionMs / 1000).toFixed(3))
            : temp;
  if (ended && !setup && !paused)
    return (
      <Slip
        reset={() => {
          reset();
          select("Track");
        }}
        change={() => {
          reset();
          select("Rival");
        }}
        again={() => {
          reset();
          if (level || boss) r.configureOpponent(opponent());
          prepare();
        }}
      />
    );
  return (
    <main id="main-content" className={"game-screen " + (setup ? "shop-floor" : "race-screen") + (liveResults ? " post-race-screen" : "")}>
      <div className="strip">
        <GameHost cinematicEnabled={cinematicEnabled} />
        {heat && (
          <div className="heat-card">
            {heatInfo.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        )}
        {setup ? (
          <div className="nameplate">
            <small>
              {practice && !event ? "Practice · " : null}
              {track.surface} · {track.road.ambientC} °C
            </small>
            <h2>{v.name}</h2>
          </div>
        ) : (
          <Ribbon />
        )}
      </div>
      {liveResults ? (
        <RunSummary state={s} onSkip={canSkipCinematic && isPostRaceMotionActive(s.postRace) ? () => setSkippedCinematic(s.race) : undefined}
          onCancel={m?.phase === "running" ? () => r.pause() : undefined} />
      ) : setup ? (
        <>
          <section className="panel fitting setup">
            <Tabs
              items={event ? (["Track", "Drive"] as const) : (["Track", "Rival", "Drive"] as const)}
              label="Race options"
              active={section}
              select={select}
            />
            {event && section !== "Drive" ? (
              <>
                <h3>{boss?.name ?? "Cup · Round " + ((cup?.round ?? 0) + 1)}</h3>
                <p>{m?.definition.vehicleName}</p>
                <small>Pro strip · {raceDistanceLabels[s.raceDistanceId]}</small>
              </>
            ) : section === "Track" ? (
              <>
                <select
                  aria-label="Race track selection"
                  value={track.id}
                  onChange={(e) => r.configureTrack(e.target.value as TrackId)}
                >
                  {tracks.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Race distance selection"
                  value={s.raceDistanceId}
                  onChange={(e) => r.configureRaceDistance(e.target.value as RaceDistanceId)}
                >
                  {Object.entries(raceDistanceLabels).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label} · {raceDistances[id as RaceDistanceId]} m
                    </option>
                  ))}
                </select>
                <small>
                  Grip {track.road.grip.toFixed(2)} ·{" "}
                  {track.road.grip >= 1 ? "Prepared" : track.road.grip > 0.8 ? "Moderate" : "Technical"}
                </small>
                <small>Free entry · No payouts</small>
              </>
            ) : section === "Rival" ? (
              <>
                <select
                  aria-label="Opponent difficulty"
                  value={level}
                  onChange={(e) => setLevel(+e.target.value)}
                >
                  <option value="0">Solo time trial</option>
                  {difficulties.map((d) => (
                    <option key={d.level} value={d.level}>
                      {d.level} · {d.name} {"▮".repeat(d.level)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Opponent archetype"
                  disabled={!level}
                  value={kind}
                  onChange={(e) => setKind(e.target.value as typeof kind)}
                >
                  <option value="any">Any available rival</option>
                  <option value="class">Match performance class</option>
                  {archetypes.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <small>{m?.definition.vehicleName ?? "Solo"}{m?.build?.installed.length ? " · " + m.build.installed.length + " upgrades" : ""}</small>
              </>
            ) : (
              <>
                <select
                  aria-label="Tree mode"
                  value={mode}
                  onChange={(e) => tree(e.target.value as TreeMode)}
                >
                  <option value="sportsman">Sportsman tree</option>
                  <option value="pro">Pro tree</option>
                </select>
                <div className="row">
                  <button aria-pressed={auto} onClick={() => r.updateSettings({ automatic: !auto })}>
                    {auto ? "Automatic" : "Manual"}
                  </button>
                  <button aria-pressed={assist} onClick={() => r.updateSettings({ stageAssist: !assist })}>
                    Stage assist
                  </button>
                </div>
                <select
                  aria-label="Driving mode"
                  value={auto ? "Beginner" : s.settings.autoClutch ? "Amateur" : "Expert"}
                  onChange={(e) => {
                    const mode = e.target.value;
                    r.updateSettings({
                      automatic: mode === "Beginner",
                      autoClutch: mode !== "Expert",
                      stageAssist: mode !== "Expert",
                    });
                  }}
                >
                  <option value="Beginner">Beginner · Automatic</option>
                  <option value="Amateur">Amateur · Auto clutch</option>
                  <option value="Expert">Expert · Full manual</option>
                </select>
              </>
            )}
            {error ? (
              <span role="alert">{error}</span>
            ) : (
              <button disabled={s.tick > 0 || ((!!event || !!level) && !m) || !!error} className="primary" onClick={prepare}>
                Race · {m ? difficulties[m.selection.difficulty - 1].name : "Solo"}
              </button>
            )}
          </section>
          <nav className="work-links">
            <Link className="button" href="/garage">
              Garage
            </Link>
            {!event && (
              <button className="button" onClick={() => select("Rival")}>
                {level ? "Level " + level : "Choose rival"}
              </button>
            )}
            {s.tick > 0 && <button onClick={reset}>Reset</button>}
          </nav>
        </>
      ) : (
        <>
          <div className="race-actions">
            {isPostRaceMotionActive(s.postRace) && cinematicEnabled && !s.settings.reducedMotion && s.settings.graphics === "standard" && (
              <button type="button" onClick={() => setSkippedCinematic(s.race)}>Skip cinematic</button>
            )}
            <PixelIconButton
              icon="pause"
              label="Pause"
              title="Pause • timed runs end"
              onClick={() => {
                if (s.status === "running") r.pause();
                else r.input.clear();
                setPause(true);
              }}
            />
            {b.phase === "ready" ? (
              <>
                <button onClick={begin}>Skip burnout</button>
                <button className="primary" onClick={r.beginBurnout}>
                  Burnout
                </button>
              </>
            ) : heat ? (
              <>
                {hardware?.includes("lock") && <Hardware label="Lock" />}
                <span>{temp}</span>
                <button disabled={rolling} className="primary" onClick={r.finishBurnout}>
                  {rolling ? "Release" : "Finish"}
                </button>
              </>
            ) : st.phase === "idle" ? (
              <>
                <span>{temp}</span>
                <button onClick={begin} className="primary">
                  Stage
                </button>
              </>
            ) : t.phase === "idle" ? (
              <>
                <button
                  data-launch=""
                  aria-pressed={st.limiterEnabled}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => r.configureLaunch(!st.limiterEnabled, st.targetRpm)}
                >
                  LC {st.targetRpm}
                </button>
                <button className="primary" disabled={!armed} onClick={run}>
                  {armed ? "Start tree" : ready ? "Wait for AI" : progress.toFixed(2) + " m"}
                </button>
              </>
            ) : (
              <button
                className="secondary"
                onClick={() =>
                  s.settings.hudDetails ? show(!details) : r.updateSettings({ hudDetails: true })
                }
              >
                {auxiliary}
              </button>
            )}
            {s.race.phase === "racing" && hardware?.includes("n2o") && (
              <Hardware label={"N₂O " + ((240 - s.nitrousTicks) / 60).toFixed(1)} />
            )}
            {st.phase === "ready" && hardware?.includes("trans") && <Hardware label="Hold" />}
            <span className={"signal " + t.phase}>
              {b.phase === "ready"
                ? "Warm tires"
                : heat
                  ? (spinning ? "SPIN " : "GAS ") + (b.elapsedTicks / 60).toFixed(1) + " s"
                  : st.phase === "idle"
                    ? "Ready"
                    : status}
            </span>
          </div>
          <div
            className="instruments"
            data-left={s.settings.leftHanded}
            style={
              {
                "--pad-alpha": s.settings.controlOpacity / 100,
                "--pad-size": s.settings.controlScale / 100,
                "--pad-gap": s.settings.controlSpacing / 10 + "px",
              } as React.CSSProperties
            }
          >
            <Dashboard />
            <DrivingControls compact automatic={auto} />
          </div>
          {paused && (
            <PixelDialog title="Pause menu" close={() => setPause(false)}>
              <p>{ended ? "Clock stopped. Pausing ends a timed attempt." : "Clock stopped"}</p>
              <button onClick={() => setPause(false)}>{ended ? "Results" : "Back to track"}</button>
              <button onClick={reset}>Reset</button>
              <div className="row">
                <Link href="/" className="button">
                  Menu
                </Link>
                <Link href="/settings" className="button">
                  Settings
                </Link>
              </div>
            </PixelDialog>
          )}
        </>
      )}
    </main>
  );
}

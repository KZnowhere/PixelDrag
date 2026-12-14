"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Tabs, Pager } from "../ui/Pixel";
import { useProfileSession, LocalProfiles } from "../save/SaveProvider";
import { useGameRuntime } from "../GameProvider";
import { usePlayerProfile } from "./usePlayerProfile";
import { MAX_NAME_LENGTH, MIN_NAME_LENGTH, STARTING_CREDITS, type PlayerProfile } from "../../domain/player";

function NameForm({ player }: { player: PlayerProfile | null }) {
  const runtime = useGameRuntime();
  const session = useProfileSession();
  const [name, setName] = useState(player?.name ?? "");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      if (player) {
        const updated = runtime.renamePlayer(name);
        setName(updated.name);
        setMessage("Name updated. Check local save status.");
      } else {
        const cryptoApi = globalThis.crypto;
        if (!cryptoApi || typeof cryptoApi.randomUUID !== "function") {
          throw new Error("A secure browser context (HTTPS or localhost) is required to create a profile.");
        }
        await session.create(cryptoApi.randomUUID(), name);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update profile.");
    }
  };
  return (
    <form onSubmit={submit} className="profile-form stack">
      <label htmlFor="player-name">Player name</label>
      <input
        id="player-name"
        name="playerName"
        autoComplete="off"
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          setError("");
          setMessage("");
        }}
        required
        maxLength={MAX_NAME_LENGTH * 2}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "name-help name-error" : "name-help"}
      />
      <p id="name-help" className="muted">
        {MIN_NAME_LENGTH}–{MAX_NAME_LENGTH} characters · letters, digits, spaces, _ and -
      </p>
      {error && (
        <p id="name-error" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <button type="submit" className="primary">
        {player ? "Save name" : "Create player profile"}
      </button>
    </form>
  );
}

const views = ["Driver", "Profiles", "Career", "Credits"] as const;
export function ProfilePanel() {
  const player = usePlayerProfile(),
    query = useSearchParams();
  const [tab, setTab] = useState<(typeof views)[number]>(
    views.find((t) => t.toLowerCase() === query.get("tab")) ?? "Driver",
  );
  const selected = query.get("tab");
  useEffect(() => {
    setTab(views.find((t) => t.toLowerCase() === selected) ?? "Driver");
  }, [selected]);
  const [prize, setPrize] = useState(0);
  const [record, setRecord] = useState(0);
  const records = player?.progression?.raceHistory ?? [];
  return (
    <main id="main-content" className="game-screen">
      <div className="workspace">
        <Tabs items={views} active={tab} select={setTab} label="Profile pages" />
        <div className="panel stack">
          {tab === "Driver" && (
            <section className="stack" aria-label="Player identity">
              <h2>{player ? player.name : "Create your profile"}</h2>
              {!player && <p>Starting balance · {STARTING_CREDITS.toLocaleString("en-US")} credits</p>}
              <NameForm key={player ? player.id + player.name : "new"} player={player} />
              {player && (
                <p className="player-id">
                  ID <code>{player.id}</code>
                </p>
              )}
              {player ? (
                <Link className="button primary" href="/garage">
                  Continue
                </Link>
              ) : (
                <button disabled>Continue</button>
              )}
            </section>
          )}
          {tab === "Profiles" && <LocalProfiles />}
          {tab === "Career" &&
            (player ? (
              <section aria-label="Progression" className="stack">
                <h2>
                  LV {player.level} · {player.xp} XP
                </h2>
                <p>
                  Credits {player.credits.toLocaleString("en-US")} · REP {player.progression?.reputation ?? 0}
                </p>
                <p>
                  {player.stats.racesCompleted} races · {player.stats.wins} wins · {player.stats.losses} losses
                </p>
                <p role="region" aria-label="Race statistics">
                  Best ¼ mile ·{" "}
                  {player.stats.bestQuarterMileMs
                    ? (player.stats.bestQuarterMileMs / 1000).toFixed(3) + " s"
                    : "No record"}
                </p>
                <p>
                  {(player.stats.totalDistanceM / 1000).toFixed(2)} km ·{" "}
                  {player.progression?.achievements.length ?? 0} achievements
                </p>
                {!!player.progression?.achievements.length && (
                  <Pager
                    index={prize}
                    count={player.progression.achievements.length}
                    change={setPrize}
                    label="achievement"
                  >
                    <span>{player.progression.achievements[prize]}</span>
                  </Pager>
                )}
                {records.length > 0 && (
                  <Pager index={record} change={setRecord} count={records.length} label="race">
                    <span>
                      {records[record].trackId} · {(records[record].etMs / 1000).toFixed(3)} s
                    </span>
                  </Pager>
                )}
              </section>
            ) : (
              <button onClick={() => setTab("Driver")}>Create profile</button>
            ))}
          {tab === "Credits" && (
            <>
              <h2>PixelDrag</h2>
              <p>Original pixel artwork and engine audio · PixelDrag</p>
              <p>Powered by Phaser, Next.js and React.</p>
              <p>Type · Jersey 10, Barlow Condensed, IBM Plex Mono, Noto Sans Thai</p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

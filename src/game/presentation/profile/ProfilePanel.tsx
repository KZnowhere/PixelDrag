"use client";

import { useState, type FormEvent } from "react";
import {useProfileSession} from "../save/SaveProvider";
import { useGameRuntime } from "../GameProvider";
import { usePlayerProfile } from "./usePlayerProfile";
import { MAX_NAME_LENGTH, MIN_NAME_LENGTH, STARTING_CREDITS, type PlayerProfile } from "../../domain/player";

function NameForm({ player }: { player: PlayerProfile | null }) {
  const runtime = useGameRuntime();
  const session=useProfileSession();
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
    <form onSubmit={submit} className="profile-form">
      <label htmlFor="player-name">Player name</label>
      <input id="player-name" name="playerName" autoComplete="off" value={name}
        onChange={event => { setName(event.target.value); setError(""); setMessage(""); }}
        required maxLength={MAX_NAME_LENGTH * 2} aria-invalid={Boolean(error)}
        aria-describedby={error ? "name-help name-error" : "name-help"} />
      <p id="name-help" className="muted">{MIN_NAME_LENGTH}–{MAX_NAME_LENGTH} Unicode characters. Letters, numbers, spaces, underscores and hyphens.</p>
      {error && <p id="name-error" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <button type="submit">{player ? "Save name" : "Create player profile"}</button>
    </form>
  );
}

export function ProfilePanel() {
  const player = usePlayerProfile();
  return (
    <>
      <section className="screen-panel profile-summary" aria-label="Player identity">
        <h2>{player ? "Player identity" : "Create your profile"}</h2>
        {!player && <p>New players start at Level 1 with {STARTING_CREDITS.toLocaleString("en-US")} in-game credits.</p>}
        <NameForm key={player ? player.id + ":" + player.name : "new"} player={player} />
        {player && <p className="player-id">Player ID: <code>{player.id}</code></p>}
      </section>
      {player && <>
        <section className="screen-panel profile-summary" aria-label="Progression">
          <h2>Progression</h2>
          <dl className="vehicle-data">
            <dt>Level</dt><dd>{player.level}</dd>
            <dt>XP</dt><dd>{player.xp.toLocaleString("en-US")}</dd>
            <dt>Credits</dt><dd>{player.credits.toLocaleString("en-US")}</dd>
          </dl>
          <p className="muted">Rewards, purchases and leveling will be enabled in later phases.</p>
        </section>
        <section className="screen-panel profile-summary" aria-label="Race statistics">
          <h2>Race statistics</h2>
          <dl className="vehicle-data">
            <dt>Races completed</dt><dd>{player.stats.racesCompleted}</dd>
            <dt>Wins</dt><dd>{player.stats.wins}</dd>
            <dt>Losses</dt><dd>{player.stats.losses}</dd>
            <dt>Best quarter-mile ET</dt><dd>{player.stats.bestQuarterMileMs === null ? "No record" : (player.stats.bestQuarterMileMs / 1000).toFixed(3) + " s"}</dd>
            <dt>Total distance</dt><dd>{(player.stats.totalDistanceM / 1000).toFixed(2)} km</dd>
          </dl>
          <p className="muted">Statistics are initialized but not populated until actual races are implemented.</p>
        </section>
      </>}
      <p className="muted">Local profile. Autosave uses browser storage; export backups from Settings. No account or cloud sync.</p>
    </>
  );
}

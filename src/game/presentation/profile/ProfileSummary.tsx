"use client";

import Link from "next/link";
import { usePlayerProfile } from "./usePlayerProfile";

export function ProfileSummary() {
  const player = usePlayerProfile();
  return (
    <section className="screen-panel profile-summary" aria-label="Player profile summary">
      {player ? <>
        <h2>{player.name}</h2>
        <p>Level {player.level} · {player.xp.toLocaleString("en-US")} XP · {player.credits.toLocaleString("en-US")} credits</p>
        <Link href="/profile">View profile</Link>
      </> : <>
        <h2>No player profile</h2>
        <p>Create your local racing identity. The development track preview is also available without a profile.</p>
        <Link href="/profile">Create profile</Link>
      </>}
      <p className="muted">Session only. Reloading the page clears the profile until the save system is implemented.</p>
    </section>
  );
}

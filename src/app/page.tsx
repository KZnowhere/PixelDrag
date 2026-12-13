import { GameHost } from "@/game/presentation/GameHost";

export default function Home() {
  return (
    <main>
      <h1>PixelDrag</h1>
      <p>F01 — Project Architecture / development preview</p>
      <GameHost />
      <p>Placeholder vehicle and track. Gameplay systems are not implemented yet.</p>
    </main>
  );
}

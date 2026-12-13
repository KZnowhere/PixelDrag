import { GameHost } from "@/game/presentation/GameHost";
import { RuntimeDebugPanel } from "@/game/presentation/RuntimeDebugPanel";

export default function Home() {
  return (
    <main>
      <h1>PixelDrag</h1>
      <p>F02 — Game State Management / development preview</p>
      <GameHost />
      <RuntimeDebugPanel />
      <p>Placeholder vehicle and track. Gameplay systems are not implemented yet.</p>
    </main>
  );
}

import Link from "next/link";
import { destinations } from "@/game/application/navigation";

export default function Home() {
  return (
    <main id="main-content" className="game-screen">
      <p className="muted">Functional prototype / Phase 01</p>
      <h1>PixelDrag</h1>
      <p>2D side-view drag racing. Choose a destination.</p>
      <div className="menu-grid">
        {destinations.filter(destination => destination.id !== "home").map(destination => (
          <Link key={destination.id} href={destination.href} className="menu-card">
            <strong>{destination.label}</strong>
            <span>{destination.description}</span>
          </Link>
        ))}
      </div>
      <p className="muted">Garage, Shop and Settings are functional navigation shells. Their game features arrive in later milestones.</p>
    </main>
  );
}

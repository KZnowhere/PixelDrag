import Link from "next/link";
import { destinations } from "@/game/application/navigation";
import { ProfileSummary } from "@/game/presentation/profile/ProfileSummary";

export default function Home() {
  return (
    <main id="main-content" className="game-screen">
      <p className="muted">Functional prototype / Phase 01</p>
      <h1>PixelDrag</h1>
      <p>2D side-view drag racing. Choose a destination.</p>
      <ProfileSummary />
      <div className="menu-grid">
        {destinations.filter(destination => destination.id !== "home").map(destination => (
          <Link key={destination.id} href={destination.href} className="menu-card">
            <strong>{destination.label}</strong>
            <span>{destination.description}</span>
          </Link>
        ))}
      </div>
      <p className="muted">Garage and Shop are development previews. Settings supports session keyboard bindings; other gameplay features arrive in later milestones.</p>
    </main>
  );
}

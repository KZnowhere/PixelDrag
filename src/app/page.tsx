import Link from "next/link";
import { destinations } from "@/game/application/navigation";
import { LocalText } from "@/game/presentation/settings/useSettings";
import { ProfileSummary } from "@/game/presentation/profile/ProfileSummary";

export default function Home() {
  return (
    <main id="main-content" className="game-screen">
      <p className="muted"><LocalText text="Functional prototype / Phase 01" /></p>
      <h1>PixelDrag</h1>
      <p><LocalText text="2D side-view drag racing. Choose a destination." /></p>
      <ProfileSummary />
      <div className="menu-grid">
        {destinations.filter(destination => destination.id !== "home").map(destination => (
          <Link key={destination.id} href={destination.href} className="menu-card">
            <strong><LocalText text={destination.label} /></strong>
            <span><LocalText text={destination.description} /></span>
          </Link>
        ))}
      </div>
      <p className="muted"><LocalText text="Garage and Shop are development previews. Settings supports session keyboard bindings; other gameplay features arrive in later milestones." /></p>
    </main>
  );
}

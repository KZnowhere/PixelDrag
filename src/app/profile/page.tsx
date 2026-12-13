import { ScreenShell } from "@/game/presentation/navigation/ScreenShell";
import { ProfilePanel } from "@/game/presentation/profile/ProfilePanel";

export const metadata = { title: "Profile | PixelDrag" };

export default function ProfilePage() {
  return <ScreenShell title="Profile" description="Create and manage your local racing identity."><ProfilePanel /></ScreenShell>;
}

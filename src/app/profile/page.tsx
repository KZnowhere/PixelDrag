import { Suspense } from "react";
import { ProfilePanel } from "@/game/presentation/profile/ProfilePanel";
export const metadata = { title: "Profile | PixelDrag" };
export default function ProfilePage() {
  return (
    <Suspense>
      <ProfilePanel />
    </Suspense>
  );
}

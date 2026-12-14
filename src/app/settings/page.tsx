import { ScreenShell } from "@/game/presentation/navigation/ScreenShell";
import { SettingsPanel } from "@/game/presentation/settings/SettingsPanel";
export const metadata = { title: "Settings | PixelDrag" };
export default function SettingsPage() {
  return (
    <ScreenShell title="Settings">
      <SettingsPanel />
    </ScreenShell>
  );
}

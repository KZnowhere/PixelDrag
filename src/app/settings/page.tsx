import { ScreenShell } from "@/game/presentation/navigation/ScreenShell";
export const metadata = { title: "Settings | PixelDrag" };
export default function SettingsPage() {
  return (
    <ScreenShell title="Settings" description="Future game preferences.">
      <section className="screen-panel"><h2>Preferences unavailable</h2><p>Language, audio, display and input preferences will be implemented in F07.</p></section>
    </ScreenShell>
  );
}

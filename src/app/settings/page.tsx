import { ScreenShell } from "@/game/presentation/navigation/ScreenShell";
import { KeybindingEditor } from "@/game/presentation/input/KeybindingEditor";
export const metadata = { title: "Settings | PixelDrag" };
export default function SettingsPage() {
  return (
    <ScreenShell title="Settings" description="Configure your session keyboard controls.">
      <KeybindingEditor />
      <section className="screen-panel"><h2>Other preferences</h2><p>Language, audio and display preferences will be implemented in F07.</p></section>
    </ScreenShell>
  );
}

import { ScreenShell } from "@/game/presentation/navigation/ScreenShell";
import { KeybindingEditor } from "@/game/presentation/input/KeybindingEditor";
import { SavePanel } from "@/game/presentation/save/SavePanel";
export const metadata = { title: "Settings | PixelDrag" };
export default function SettingsPage() {
  return (
    <ScreenShell title="Settings" description="Configure keyboard controls and manage local saves.">
      <KeybindingEditor />
      <SavePanel />
      <section className="screen-panel"><h2>Other preferences</h2><p>Language, audio and display preferences will be implemented in F07.</p></section>
    </ScreenShell>
  );
}

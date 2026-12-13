import { ScreenShell } from "@/game/presentation/navigation/ScreenShell";
import { KeybindingEditor } from "@/game/presentation/input/KeybindingEditor";
import { SettingsPanel } from "@/game/presentation/settings/SettingsPanel";
import { SavePanel } from "@/game/presentation/save/SavePanel";
export const metadata = { title: "Settings | PixelDrag" };
export default function SettingsPage() {
  return (
    <ScreenShell title="Settings" description="Configure game preferences and manage local saves.">
      <SettingsPanel />
      <KeybindingEditor />
      <SavePanel />
    </ScreenShell>
  );
}

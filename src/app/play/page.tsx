import { PlayPreview } from "@/game/presentation/navigation/PlayPreview";
import { ScreenShell } from "@/game/presentation/navigation/ScreenShell";
export const metadata = { title: "Play | PixelDrag" };
export default function PlayPage() {
  return <ScreenShell title="Play" description="Prototype track and simulation diagnostics."><PlayPreview /></ScreenShell>;
}

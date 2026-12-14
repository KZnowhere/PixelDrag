import { GameSound } from "@/game/presentation/audio/GameSound";
import { Controllers } from "@/game/presentation/input/Controllers";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { GameProvider } from "@/game/presentation/GameProvider";
import { SaveProvider } from "@/game/presentation/save/SaveProvider";
import { SettingsEffects } from "@/game/presentation/settings/SettingsEffects";
import { LocalText } from "@/game/presentation/settings/useSettings";
import { GameNavigation } from "@/game/presentation/navigation/GameNavigation";

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };
export const metadata: Metadata = {
  title: "PixelDrag",
  description: "2D side-view drag racing — pixel motorsport",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <GameProvider>
          <SaveProvider>
            <SettingsEffects />
            <GameSound />
            <Controllers />
            <a className="skip-link" href="#main-content">
              <LocalText text="Skip to content" />
            </a>
            <GameNavigation />
            {children}
          </SaveProvider>
        </GameProvider>
      </body>
    </html>
  );
}

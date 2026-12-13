import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { GameProvider } from "@/game/presentation/GameProvider";
import { SaveProvider } from "@/game/presentation/save/SaveProvider";
import { GameNavigation } from "@/game/presentation/navigation/GameNavigation";

export const metadata: Metadata = {
  title: "PixelDrag",
  description: "2D side-view drag racing — functional prototype",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><GameProvider><SaveProvider><a className="skip-link" href="#main-content">Skip to content</a><GameNavigation />{children}</SaveProvider></GameProvider></body></html>;
}

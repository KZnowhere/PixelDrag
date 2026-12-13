import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { GameProvider } from "@/game/presentation/GameProvider";
import { GameNavigation } from "@/game/presentation/navigation/GameNavigation";

export const metadata: Metadata = {
  title: "PixelDrag",
  description: "2D side-view drag racing — functional prototype",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><GameProvider><a className="skip-link" href="#main-content">Skip to content</a><GameNavigation />{children}</GameProvider></body></html>;
}

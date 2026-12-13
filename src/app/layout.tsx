import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { GameProvider } from "@/game/presentation/GameProvider";

export const metadata: Metadata = {
  title: "PixelDrag",
  description: "2D side-view drag racing — functional prototype",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><GameProvider>{children}</GameProvider></body></html>;
}

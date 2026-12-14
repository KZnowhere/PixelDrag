import type { ReactNode } from "react";
import { LocalText } from "../settings/useSettings";
export function ScreenShell({ title, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <main id="main-content" className="game-screen">
      <h1 className="sr">
        <LocalText text={title} />
      </h1>
      {children}
    </main>
  );
}

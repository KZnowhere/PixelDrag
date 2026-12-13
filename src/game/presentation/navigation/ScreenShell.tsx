import Link from "next/link";
import type { ReactNode } from "react";
import { LocalText } from "../settings/useSettings";

export function ScreenShell({ title, description, children }: {
  title: string; description: string; children?: ReactNode;
}) {
  return (
    <main id="main-content" className="game-screen">
      <Link href="/" className="back-link"><LocalText text="Back to Main Menu" /></Link>
      <h1><LocalText text={title} /></h1>
      <p className="muted"><LocalText text={description} /></p>
      {children}
    </main>
  );
}

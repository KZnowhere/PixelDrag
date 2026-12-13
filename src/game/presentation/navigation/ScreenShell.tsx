import Link from "next/link";
import type { ReactNode } from "react";

export function ScreenShell({ title, description, children }: {
  title: string; description: string; children?: ReactNode;
}) {
  return (
    <main id="main-content" className="game-screen">
      <Link href="/" className="back-link">Back to Main Menu</Link>
      <h1>{title}</h1>
      <p className="muted">{description}</p>
      {children}
    </main>
  );
}

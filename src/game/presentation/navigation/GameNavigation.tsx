"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { applyScreenPolicy, destinations, resolveScreen } from "../../application/navigation";
import { useGameRuntime } from "../GameProvider";
import { useTranslation } from "../settings/useSettings";

export function GameNavigation() {
  const t = useTranslation();
  const pathname = usePathname();
  const runtime = useGameRuntime();
  const current = resolveScreen(pathname);
  useEffect(() => { applyScreenPolicy(pathname, runtime); }, [pathname, runtime]);

  return (
    <header className="app-header">
      <Link className="wordmark" href="/">PixelDrag</Link>
      <nav aria-label={t("Game navigation")} className="game-nav">
        {destinations.map(destination => (
          <Link key={destination.id} href={destination.href}
            aria-current={current?.id === destination.id ? "page" : undefined}>
            {t(destination.label)}
          </Link>
        ))}
      </nav>
    </header>
  );
}

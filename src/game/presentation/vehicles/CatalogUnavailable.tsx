"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { playableCatalog } from "../../domain/vehicles/availability";
import { usePlayerProfile } from "../profile/usePlayerProfile";
import { useTranslation } from "../settings/useSettings";
import { Wordmark } from "../ui/Wordmark";

/** Do not mount vehicle-dependent screens while the release catalog is empty. */
export function CatalogGate({ section, children }: { section: string; children: ReactNode }) {
  return playableCatalog.listVehicles().length ? children : <CatalogUnavailable section={section} />;
}
export function CatalogUnavailable({ section }: { section: string }) {
  const t = useTranslation();
  const player = usePlayerProfile();
  const owned = player?.progression?.vehicles.length ?? 0;
  return (
    <main id="main-content" className="game-screen catalog-unavailable">
      <section className="panel catalog-notice" aria-label={t("Vehicle catalog status")}>
        {section === "Main Menu" ? <h1><Wordmark /></h1> : <h1>{t(section)}</h1>}
        <h2>{t("No released vehicles yet")}</h2>
        <p>{t("The first vehicle is in development. Racing and vehicle purchases are temporarily unavailable.")}</p>
        {owned > 0 && <p>{t("Saved vehicles retained")}: {owned}</p>}
        <nav aria-label={t("Main Menu")} className="catalog-actions">
          <Link className="button" href="/profile">{t("Profile")}</Link>
          <Link className="button" href="/settings">{t("Settings")}</Link>
          {section === "Main Menu" ?
            <><Link className="button" href="/garage">{t("Garage")}</Link>
            <Link className="button" href="/shop?tab=cars">{t("Dealership")}</Link></> :
            <Link className="button" href="/">{t("Main Menu")}</Link>}
        </nav>
      </section>
    </main>
  );
}

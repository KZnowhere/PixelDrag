"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { playableCatalog } from "../../domain/vehicles/availability";
import { packageVehicleContent } from "../../domain/vehicles/catalog";
import { projectVehicleOwnership } from "../../domain/vehicles/legacyOwnership";
import { usePlayerProfile } from "../profile/usePlayerProfile";
import { useProfileSession } from "../save/SaveProvider";
import { useTranslation } from "../settings/useSettings";
import { Wordmark } from "../ui/Wordmark";
import { Pager } from "../ui/Pixel";
import { useOptionalSelectedVehicle } from "./VehicleCatalogPanel";
import { manifests } from "../art/manifest";

/** Showroom browsing is independent of selected/owned vehicle.
 * Garage and track require a selected released car; legacy data is read-only here.
 */
export function CatalogGate({ section, children }: { section: string; children: ReactNode }) {
  const selected = useOptionalSelectedVehicle();
  const player = usePlayerProfile();
  const blockedEvent = !playableCatalog.fixtures && projectVehicleOwnership(player?.progression).blockedEvent;
  // Old fixture selections can still be resolved during the save/test migration,
  // but must not mount a screen that expects a removed visual model.
  const hasReleased = playableCatalog.listVehicles().some(v => !!manifests[v.id]);
  const available = section === "Shop" ? hasReleased : hasReleased && !!selected && !!manifests[selected.id];
  return available && !blockedEvent ? children : <CatalogUnavailable section={section} blockedEvent={blockedEvent} />;
}

export function CatalogUnavailable({ section, blockedEvent = false, archive = false }: { section: string; blockedEvent?: boolean; archive?: boolean }) {
  const t = useTranslation();
  const player = usePlayerProfile();
  const { archived: legacy, blockedEvent: savedEventBlocked } = projectVehicleOwnership(player?.progression);
  const session = useProfileSession();
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState("");
  const unavailableCup = !playableCatalog.fixtures && savedEventBlocked ? player?.progression?.bracket : undefined;
  async function closeCup(id: string) {
    if (closing || !window.confirm(t("Archive this unavailable cup? Completed rounds are retained. No refund or prize will be issued."))) return;
    setClosing(true); setCloseError("");
    try { await session.archiveUnavailableCup(id); }
    catch (e) { setCloseError(e instanceof Error ? e.message : String(e)); }
    finally { setClosing(false); }
  }
  const [index, choose] = useState(0);
  const count = playableCatalog.listVehicles().length;
  const noCatalog = count === 0;
  const saved = legacy.length ? legacy[index % legacy.length] : undefined;
  return (
    <main id="main-content" className="game-screen catalog-unavailable">
      <section className="panel catalog-notice" aria-label={t("Vehicle catalog status")}>
        {section === "Main Menu" ? <h1><Wordmark /></h1> : <h1>{t(section)}</h1>}
        <h2>{t(archive ? "Saved vehicle archive" : noCatalog ? "No released vehicles yet" : blockedEvent ? "Saved event unavailable" : "No playable vehicle selected")}</h2>
        <p>{t(archive ? "Archived vehicles cannot enter normal races or be purchased."
          : noCatalog ? "The first vehicle is in development. Racing and vehicle purchases are temporarily unavailable."
          : blockedEvent ? "Your saved event is retained. It cannot be resumed with unavailable vehicles."
          : "Purchase a released vehicle to enter the garage and race.")}</p>
        {legacy.length > 0 && <p>{t("Saved vehicles retained")}: {legacy.length}</p>}
        {section === "Garage" && saved && (
          <section className="catalog-legacy" aria-label={t("Saved vehicle archive")}>
            <Pager index={index % legacy.length} count={legacy.length} change={choose} label="saved vehicle">
              <strong>{packageVehicleContent.getPackage(saved.configuration.vehicleId)?.chassis.name ?? saved.configuration.vehicleId}</strong>
            </Pager>
            <small>{t("Archived vehicle — read only")}</small>
          </section>
        )}
        {section === "Shop" && player && <small>{t("Saved inventory")}: {player.progression?.parts.reduce((sum, part) => sum + part.quantity, 0) ?? 0}</small>}
        {player?.pendingRace && (!playableCatalog.has(player.pendingRace.pass.vehicleId) || savedEventBlocked) && (
          <p role="status">Historical race reward retained in save. Settlement is unavailable; export a backup before making changes.</p>
        )}
        {unavailableCup && <>
          <small>{t("Your saved event is retained. It cannot be resumed with unavailable vehicles.")}</small>
          <button disabled={closing || !!player?.pendingRace} onClick={() => void closeCup(unavailableCup.id)}>{t("Archive unavailable cup")}</button>
        </>}
        {closeError && <small role="alert">{closeError}</small>}
        <nav aria-label={t("Main Menu")} className="catalog-actions">
          <Link className="button" href="/profile">{t("Profile")}</Link>
          <Link className="button" href="/settings">{t("Settings")}</Link>
          {(section !== "Garage" || archive) && <Link className="button" href="/garage">{t("Garage")}</Link>}
          {section !== "Shop" && <Link className="button" href="/shop?tab=cars">{t("Dealership")}</Link>}
          {section !== "Main Menu" && <Link className="button" href="/">{t("Main Menu")}</Link>}
        </nav>
      </section>
    </main>
  );
}

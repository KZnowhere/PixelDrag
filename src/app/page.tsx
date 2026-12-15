"use client";
import { appearance } from "@/game/domain/store";
import { active } from "@/game/domain/workshop";
import { usePlayerProfile } from "@/game/presentation/profile/usePlayerProfile";
import { useEffect } from "react";
import { Car } from "@/game/presentation/art/Car";
import { manifests } from "@/game/presentation/art/manifest";
import Link from "next/link";
import { Wordmark } from "@/game/presentation/ui/Wordmark";
import { Icon } from "@/game/presentation/ui/Pixel";
import { Scenery } from "@/game/presentation/art/Scenery";
import { useTranslation } from "@/game/presentation/settings/useSettings";
import { useOptionalSelectedVehicle, useSelectedVehicle } from "@/game/presentation/vehicles/VehicleCatalogPanel";
import { CatalogUnavailable } from "@/game/presentation/vehicles/CatalogUnavailable";
import { projectVehicleOwnership } from "@/game/domain/vehicles/legacyOwnership";
import { playableCatalog } from "@/game/domain/vehicles/availability";

export default function Home() {
  const vehicle = useOptionalSelectedVehicle();
  const player = usePlayerProfile();
  const blocked = !playableCatalog.fixtures && projectVehicleOwnership(player?.progression).blockedEvent;
  return vehicle && manifests[vehicle.id] && !blocked ? <HomeWithVehicle /> : <CatalogUnavailable section="Main Menu" blockedEvent={blocked} />;
}

function HomeWithVehicle() {
  const vehicle = useSelectedVehicle(),
    t = useTranslation();
  const owned = active(usePlayerProfile()?.progression, vehicle.id);
  useEffect(() => {
    const choose = (event: KeyboardEvent) => {
      if (
        document.querySelector("dialog[open]") ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        !event.key.startsWith("Arrow")
      )
        return;
      const items = [...document.querySelectorAll<HTMLAnchorElement>(".dock a")];
      const i = items.indexOf(document.activeElement as HTMLAnchorElement);
      const by = event.key === "ArrowLeft" ? -1 : event.key === "ArrowUp" ? -2 : event.key === "ArrowDown" ? 2 : 1;
      event.preventDefault();
      items[i < 0 ? 0 : (i + items.length + by) % items.length]?.focus();
    };
    window.addEventListener("keydown", choose);
    return () => window.removeEventListener("keydown", choose);
  }, []);
  return (
    <main id="main-content" className="home">
      <Scenery />
      <h1>
        <Wordmark />
      </h1>
      <Link className="feature" href="/garage" aria-label={"Inspect " + vehicle.name}>
        <Car id={vehicle.id} look={appearance(owned)} driver />
      </Link>
      <nav className="dock" aria-label="Main menu">
        {(
          [
            ["race", "Race", "/play"],
            ["garage", "Garage", "/garage"],
            ["car", "Dealership", "/shop?tab=cars"],
            ["shop", "Store", "/shop"],
          ] as const
        ).map(([icon, label, href]) => (
          <Link key={icon} href={href} className={"dock-" + icon}>
            <span>
              <Icon name={icon} />
              {t(label)}
            </span>
          </Link>
        ))}
      </nav>
    </main>
  );
}

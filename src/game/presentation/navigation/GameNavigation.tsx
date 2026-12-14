"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { applyScreenPolicy, destinations, resolveScreen } from "../../application/navigation";
import { useGameRuntime } from "../GameProvider";
import { useTranslation, useSettings } from "../settings/useSettings";
import { usePlayerProfile } from "../profile/usePlayerProfile";
import { Icon, Money, PixelDialog, PixelIconButton } from "../ui/Pixel";
import { Helmet } from "../ui/Wordmark";
import { viewportPreset } from "../ui/viewport";

export function GameNavigation() {
  const pathname = usePathname(),
    runtime = useGameRuntime(),
    t = useTranslation(),
    settings = useSettings();
  const player = usePlayerProfile();
  const current = resolveScreen(pathname);
  const home = pathname === "/";
  const onMenuKey = (event: React.KeyboardEvent) => {
    if (!event.key.startsWith("Arrow")) return;
    const buttons = [...document.querySelectorAll<HTMLElement>("dialog[open] .game-nav a")];
    const i = buttons.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    event.preventDefault();
    const by = event.key === "ArrowUp" ? -2 : event.key === "ArrowDown" ? 2 : event.key === "ArrowLeft" ? -1 : 1;
    buttons[(i + buttons.length + by) % buttons.length].focus();
  };
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    applyScreenPolicy(pathname, runtime);
    setMenu(false);
    const root = document.documentElement;
    root.dataset.scene = current?.id ?? "other";
    const resize = () => {
      const width = window.visualViewport?.width ?? innerWidth;
      const height = window.visualViewport?.height ?? innerHeight;
      root.dataset.viewport = viewportPreset(width, height);
      if ((visualViewport?.scale ?? 1) === 1) root.style.setProperty("--screen", Math.round(height) + "px");
      root.dataset.touch = String(navigator.maxTouchPoints > 0);
    };
    resize();
    window.addEventListener("resize", resize);
    visualViewport?.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      visualViewport?.removeEventListener("resize", resize);
    };
  }, [current, pathname, runtime]);
  return (
    <header className={"app-header " + (home ? "home-header" : "")}>
      {home ? (
        <Link className="driver" href="/profile" aria-label={t("Profile")}>
          <Helmet />
          <span>
            <b>{player?.name ?? t("Guest driver")}</b>
            <small>
              {player ? "LV " + player.level + " · " + player.xp + " XP" : t("Create profile")} <span>›</span>
            </small>
          </span>
        </Link>
      ) : (
        <nav className="game-nav">
          <Link href="/" className="square" aria-label={t("Back to Main Menu")}>
            <Icon name="back" />
          </Link>
          {current && (
            <Link href={current.href} aria-current="page">
              {t(current.id === "play" ? "Race" : current.label)}
            </Link>
          )}
        </nav>
      )}
      <div className="utilities">
        {player && <Money credits={player.credits} />}
        {home && (
          <Link href="/garage?tab=events&section=rivals" className="square" aria-label={t("Career")} title={t("Career")}>
            <Icon name="cup" />
          </Link>
        )}
        {home && (
          <PixelIconButton
            className="square"
            icon={settings.muted ? "mute" : "audio"}
            label={settings.muted ? "Unmute" : "Mute"}
            onClick={() => runtime.updateSettings({ muted: !settings.muted })}
          />
        )}
        {pathname !== "/settings" && (
          <Link href="/settings" className="square" aria-label={t("Settings")} title={t("Settings")}>
            <Icon name="gear" />
          </Link>
        )}
        <PixelIconButton
          className="square"
          icon="menu"
          label="Open game menu"
          onClick={() => {
            runtime.input.clear();
            setMenu(true);
          }}
        />
      </div>
      {menu && (
        <PixelDialog title={t("Game navigation")} close={() => setMenu(false)}>
          <nav className="game-nav menu-dialog" onKeyDown={onMenuKey} aria-label={t("Game navigation")}>
            {destinations.map((d) => (
              <Link key={d.id} href={d.href} onClick={() => setMenu(false)}>
                {t(d.id === "play" ? "Race" : d.label)}
              </Link>
            ))}
            <Link href="/garage?tab=tune">{t("Tuning")}</Link>
            <Link href="/play?view=bench">Test bench</Link>
            <Link href="/profile?tab=profiles" onClick={() => setMenu(false)}>
              {t("New Game")}
            </Link>
            {player ? (
              <Link href="/garage?resume=1" aria-label={t("Continue")} onClick={() => setMenu(false)}>
                {t("Continue")}
              </Link>
            ) : (
              <Link href="/profile?tab=credits">{t("Credits")}</Link>
            )}
          </nav>
        </PixelDialog>
      )}
    </header>
  );
}

"use client";

import { useEffect, useSyncExternalStore, type PointerEvent } from "react";
import { actions, actionLabels, keyLabel, type InputAction } from "../../application/input/bindings";
import { useGameRuntime } from "../GameProvider";
import type { TreeMode } from "../../domain/burnout/tree";
import type { LaunchPurpose } from "../../domain/burnout/raceHandoff";
import { racingHud } from "../racing/hudModel";
import { useTranslation } from "../settings/useSettings";

function isInteractive(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    Boolean(
      target.closest(
        "input, select, textarea, button, a, [contenteditable]:not([contenteditable='false']), [role='textbox']",
      ),
    )
  );
}

function blocksDrivingKey(event: KeyboardEvent): boolean {
  const target = event.target;
  if (!(target instanceof Element)) return false;
  if (
    target.closest("input, select, textarea, [contenteditable]:not([contenteditable='false']), [role='textbox']")
  )
    return true;
  // Keep native button/link activation, but allow W/S/Q/E after Start clock receives focus.
  return (event.code === "Space" || event.code === "Enter") && isInteractive(target);
}

export function DrivingControls({
  treeSelection,
  compact = false,
  automatic = false,
}: { compact?: boolean; automatic?: boolean; treeSelection?: { mode: TreeMode; purpose: LaunchPurpose } } = {}) {
  const t = useTranslation();
  const runtime = useGameRuntime();
  const { input } = runtime;
  const read = compact ? () => runtime.getSnapshot().settings : runtime.getSnapshot;
  const view = useSyncExternalStore<
    ReturnType<typeof runtime.getSnapshot> | ReturnType<typeof runtime.getSnapshot>["settings"]
  >(runtime.subscribe, read, read);
  const gameState = "tick" in view ? view : runtime.getSnapshot();
  const snapshot = useSyncExternalStore(input.subscribe, input.getSnapshot, input.getSnapshot);

  const hud = treeSelection ? racingHud(gameState, snapshot.held) : null;
  const ready =
    (hud?.canStartTree ?? false) &&
    !(treeSelection?.purpose === "race" && gameState.aiMatch && !gameState.aiMatch.ready);
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (
        document.hidden ||
        document.querySelector("dialog[open]") ||
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        blocksDrivingKey(event)
      )
        return;
      if (event.code === "Escape" && !isInteractive(event.target) && runtime.getSnapshot().status === "running") {
        event.preventDefault();
        input.clear();
        runtime.pause();
        return;
      }
      if (input.keyDown(event.code, event.repeat)) event.preventDefault();
    };
    const up = (event: KeyboardEvent) => {
      input.keyUp(event.code);
    };
    const clear = () => {
      input.clear();
    };
    const focus = (event: FocusEvent) => {
      if (
        isInteractive(event.target) &&
        !(event.target instanceof Element && event.target.closest(".driving-grid,.race-actions"))
      )
        clear();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    window.addEventListener("pagehide", clear);
    document.addEventListener("visibilitychange", clear);
    document.addEventListener("focusin", focus);
    window.addEventListener("orientationchange", clear);
    screen.orientation?.addEventListener("change", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      window.removeEventListener("pagehide", clear);
      document.removeEventListener("visibilitychange", clear);
      document.removeEventListener("focusin", focus);
      window.removeEventListener("orientationchange", clear);
      screen.orientation?.removeEventListener("change", clear);
      clear();
    };
  }, [input, runtime]);

  const pointerDown = (event: PointerEvent<HTMLButtonElement>, action: InputAction) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    if (gameState.settings.vibration && event.pointerType === "touch") navigator.vibrate?.(12);
    input.press("pointer:" + event.pointerId, action);
  };
  const pointerEnd = (event: PointerEvent<HTMLButtonElement>) => {
    input.release("pointer:" + event.pointerId);
  };

  return (
    <section
      className={compact ? "input-panel racing-input" : "screen-panel input-panel"}
      tabIndex={0}
      aria-label={t("Driving controls")}
    >
      {!compact && (
        <>
          <h2>{t("Driving controls")}</h2>
          <p className="muted">
            Hold pedals and tap gears. Keyboard works in Play; focus this panel to use all bound keys. Form fields
            and native button activation retain their usual behavior. Inputs drive the shared vehicle simulation.
            Escape pauses free driving or aborts a timed run when driving focus is active.
          </p>
          <p className="driving-key-guide">
            {actions.map((action) => (
              <span key={action}>
                {t(actionLabels[action])}: <kbd>{keyLabel(snapshot.bindings[action])}</kbd>
              </span>
            ))}
          </p>
        </>
      )}
      {hud && (
        <div className="cockpit-quick-status" role="group" aria-label="Driving status">
          <span
            aria-label="Controls start signal"
            data-signal={
              hud.lights.red
                ? "red"
                : hud.lights.green
                  ? "green"
                  : hud.lights.amber.some(Boolean)
                    ? "amber"
                    : "idle"
            }
          >
            {hud.lights.red
              ? "RED"
              : hud.lights.green
                ? "GREEN"
                : hud.lights.amber.some(Boolean)
                  ? "AMBER " +
                    hud.lights.amber
                      .map((on, i) => (on ? i + 1 : ""))
                      .filter(Boolean)
                      .join("/")
                  : hud.treePhase === "countdown"
                    ? "WAIT"
                    : hud.staged
                      ? "STAGED"
                      : hud.preStage
                        ? "PRE-STAGE"
                        : "—"}
          </span>
          <span>
            {hud.gear} · {Math.round(hud.rpm)} RPM
          </span>
          <span>{hud.speedKmh.toFixed(1)} km/h</span>
          <span>ET {hud.etMs === null ? "—" : (hud.etMs / 1000).toFixed(3) + " s"}</span>
        </div>
      )}
      <div className="driving-grid">
        {actions
          .filter((action) => !automatic || !action.startsWith("shift"))
          .map((action) => (
            <button
              data-action={action}
              key={action}
              type="button"
              className="driving-button"
              aria-pressed={snapshot.held[action]}
              onPointerDown={(event) => pointerDown(event, action)}
              onPointerUp={pointerEnd}
              onPointerCancel={pointerEnd}
              onLostPointerCapture={pointerEnd}
              onContextMenu={(event) => event.preventDefault()}
              onKeyDown={(event) => {
                if (event.code !== "Space" && event.code !== "Enter") return;
                event.preventDefault();
                if (!event.repeat) input.press("button:" + action + ":" + event.code, action);
              }}
              onKeyUp={(event) => {
                if (event.code !== "Space" && event.code !== "Enter") return;
                event.preventDefault();
                input.release("button:" + action + ":" + event.code);
              }}
              onBlur={() => {
                input.release("button:" + action + ":Space");
                input.release("button:" + action + ":Enter");
              }}
              onClick={(event) => {
                if (event.detail !== 0 || snapshot.held[action]) return;
                // Assistive technology can activate discrete shift commands.
                if (action === "shiftUp" || action === "shiftDown") {
                  input.press("assist:" + action, action);
                  input.release("assist:" + action);
                }
              }}
            >
              <strong>{t(actionLabels[action])}</strong>
              <kbd>{keyLabel(snapshot.bindings[action])}</kbd>
              <kbd className="pad-key">
                {{ throttle: "RT", brake: "LT", clutch: "X", shiftUp: "RB", shiftDown: "LB" }[action].replace(
                  /^[LR]/,
                  (m) => (gameState.settings.padLayout === "standard" ? m : m === "R" ? "L" : "R"),
                )}
              </kbd>
              <span>{t(snapshot.held[action] ? "Pressed" : "Released")}</span>
            </button>
          ))}
      </div>
      {!compact && (
        <div className="save-actions cockpit-actions">
          {treeSelection && (
            <button
              type="button"
              disabled={!ready}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => runtime.startTree(treeSelection.mode, treeSelection.purpose)}
            >
              Start selected tree ({treeSelection.mode === "pro" ? "Pro" : "Sportsman"} · {treeSelection.purpose})
            </button>
          )}
          <button type="button" onClick={() => input.clear()}>
            {t("Release all controls")}
          </button>
          <button type="button" disabled={gameState.status !== "running"} onClick={() => runtime.pause()}>
            Pause / abort run
          </button>
        </div>
      )}
    </section>
  );
}

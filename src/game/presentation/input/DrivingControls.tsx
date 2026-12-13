"use client";

import { useEffect, useSyncExternalStore, type PointerEvent } from "react";
import { actions, actionLabels, keyLabel, type InputAction } from "../../application/input/bindings";
import { useGameRuntime } from "../GameProvider";
import { useTranslation } from "../settings/useSettings";

function isInteractive(target: EventTarget | null): boolean {
  return target instanceof Element &&
    Boolean(target.closest("input, select, textarea, button, a, [contenteditable]:not([contenteditable='false']), [role='textbox']"));
}

function blocksDrivingKey(event: KeyboardEvent): boolean {
  const target = event.target;
  if (!(target instanceof Element)) return false;
  if (target.closest("input, select, textarea, [contenteditable]:not([contenteditable='false']), [role='textbox']")) return true;
  // Keep native button/link activation, but allow W/S/Q/E after Start clock receives focus.
  return (event.code === "Space" || event.code === "Enter") && isInteractive(target);
}

export function DrivingControls() {
  const t = useTranslation();
  const runtime = useGameRuntime();
  const { input } = runtime;
  const snapshot = useSyncExternalStore(input.subscribe, input.getSnapshot, input.getSnapshot);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (document.hidden || event.defaultPrevented || event.isComposing ||
          event.ctrlKey || event.metaKey || event.altKey || blocksDrivingKey(event)) return;
      if (event.code === "Escape" && !isInteractive(event.target) && runtime.getSnapshot().status === "running") {
        event.preventDefault(); input.clear(); runtime.pause(); return;
      }
      if (input.keyDown(event.code, event.repeat)) event.preventDefault();
    };
    const up = (event: KeyboardEvent) => { input.keyUp(event.code); };
    const clear = () => { input.clear(); };
    const focus = (event: FocusEvent) => { if (isInteractive(event.target)) clear(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    window.addEventListener("pagehide", clear);
    document.addEventListener("visibilitychange", clear);
    document.addEventListener("focusin", focus);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      window.removeEventListener("pagehide", clear);
      document.removeEventListener("visibilitychange", clear);
      document.removeEventListener("focusin", focus);
      clear();
    };
  }, [input, runtime]);

  const pointerDown = (event: PointerEvent<HTMLButtonElement>, action: InputAction) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    input.press("pointer:" + event.pointerId, action);
  };
  const pointerEnd = (event: PointerEvent<HTMLButtonElement>) => {
    input.release("pointer:" + event.pointerId);
  };

  return (
    <section className="screen-panel input-panel" tabIndex={0} aria-label={t("Driving controls")}>
      <h2>{t("Driving controls")}</h2>
      <p className="muted">Hold pedals and tap gears. Keyboard works in Play; focus this panel to use all bound keys. Form fields and native button activation retain their usual behavior. Inputs drive the shared vehicle simulation. Escape pauses free driving or aborts a timed run when driving focus is active.</p>
      <p className="driving-key-guide">{actions.map(action=><span key={action}>{t(actionLabels[action])}: <kbd>{keyLabel(snapshot.bindings[action])}</kbd></span>)}</p>
      <div className="driving-grid">
        {actions.map(action => (
          <button key={action} type="button" className="driving-button"
            aria-pressed={snapshot.held[action]}
            onPointerDown={event => pointerDown(event, action)}
            onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onLostPointerCapture={pointerEnd}
            onContextMenu={event => event.preventDefault()}
            onKeyDown={event => {
              if (event.code !== "Space" && event.code !== "Enter") return;
              event.preventDefault();
              if (!event.repeat) input.press("button:" + action + ":" + event.code, action);
            }}
            onKeyUp={event => {
              if (event.code !== "Space" && event.code !== "Enter") return;
              event.preventDefault();
              input.release("button:" + action + ":" + event.code);
            }}
            onBlur={() => {
              input.release("button:" + action + ":Space");
              input.release("button:" + action + ":Enter");
            }}
            onClick={event => {
              if (event.detail !== 0 || snapshot.held[action]) return;
              // Assistive technology can activate discrete shift commands.
              if (action === "shiftUp" || action === "shiftDown") {
                input.press("assist:" + action, action);
                input.release("assist:" + action);
              }
            }}>
            <strong>{t(actionLabels[action])}</strong>
            <kbd>{keyLabel(snapshot.bindings[action])}</kbd>
            <span>{t(snapshot.held[action] ? "Pressed" : "Released")}</span>
          </button>
        ))}
      </div>
      <button type="button" onClick={() => input.clear()}>{t("Release all controls")}</button>
    </section>
  );
}

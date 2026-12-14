"use client";
import { useEffect } from "react";
import { padAdapter } from "../../application/input/pad";
import { useGameRuntime } from "../GameProvider";

export function Controllers() {
  const runtime = useGameRuntime();
  useEffect(() => {
    const pad = padAdapter(runtime.input);
    let frame = 0,
      connected = false;
    const method = (kind: string) => {
      document.documentElement.dataset.input = kind;
    };
    const key = (e: KeyboardEvent) => {
      method("keyboard");
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector("dialog[open]")) return;
      if (
        e.code === "KeyL" &&
        !Object.values(runtime.input.getSnapshot().bindings).includes(e.code) &&
        !(e.target instanceof HTMLInputElement)
      ) {
        document.querySelector<HTMLButtonElement>("[data-launch]")?.click();
      }
    };
    const pointer = (e: PointerEvent) => method(e.pointerType);
    const cancel = () => pad.cancel();
    const poll = () => {
      frame = requestAnimationFrame(poll);
      if (document.hidden) return;
      const controller = Array.from(navigator.getGamepads?.() ?? []).find((p) => p?.connected);
      if (!controller) {
        if (connected) {
          cancel();
          connected = false;
          method("keyboard");
        }
        return;
      }
      connected = true;
      const values = controller.buttons.map((b) => b.value);
      const dialog = document.querySelector<HTMLDialogElement>("dialog[open]");
      const drive = !!document.querySelector(".input-panel") && !dialog;
      const state = pad.sample(values, runtime.getSnapshot().settings, drive);
      if (!state) return;
      if (values.some((v) => v > 0.45)) method("gamepad");
      if (!Object.values(state).some(Boolean)) return;
      const root = dialog ?? document;
      const focus = [
        ...root.querySelectorAll<HTMLElement>("button:enabled,a[href],select:enabled,input:enabled"),
      ].filter((e) => e.offsetWidth && !e.closest(".skip-link,.driving-grid"));
      const el = document.activeElement as HTMLElement;
      const index = focus.indexOf(el);
      if (state.back || state.pause) {
        const target =
          dialog?.querySelector<HTMLButtonElement>('[aria-label="Close"]') ??
          document.querySelector<HTMLButtonElement>(
            '.race-actions button,.game-nav a[href="/"],[aria-label="Open game menu"]',
          );
        target?.click();
      } else if (state.launch && drive) document.querySelector<HTMLButtonElement>("[data-launch]")?.click();
      else if (state.confirm && index >= 0) el.click();
      else if (
        (state.left || state.right) &&
        (el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type === "range"))
      ) {
        const delta = state.left ? -1 : 1;
        if (el instanceof HTMLSelectElement) {
          let next = el.selectedIndex;
          for (let i = 0; i < el.options.length; i++) {
            next = (next + delta + el.options.length) % el.options.length;
            if (!el.options[next].disabled) break;
          }
          el.selectedIndex = next;
          el.dispatchEvent(new Event("change", { bubbles: true }));
        } else {
          if (delta > 0) el.stepUp();
          else el.stepDown();
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
      } else if (focus.length) {
        const next = index < 0 ? 0 : (index + (state.left || state.up ? -1 : 1) + focus.length) % focus.length;
        focus[next].focus({ preventScroll: !focus[next].closest(".bench") });
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", pointer);
    window.addEventListener("blur", cancel);
    window.addEventListener("orientationchange", cancel);
    frame = requestAnimationFrame(poll);
    return () => {
      cancelAnimationFrame(frame);
      cancel();
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", pointer);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("orientationchange", cancel);
    };
  }, [runtime]);
  return null;
}

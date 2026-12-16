"use client";
import { useEffect } from "react";
import { useGameRuntime } from "../GameProvider";
import { soundBank } from "./audio";

export function GameSound() {
  const runtime = useGameRuntime();
  useEffect(() => {
    let ctx: AudioContext | undefined, bank: ReturnType<typeof soundBank> | undefined;
    const unlock = () => {
      if (!window.AudioContext || document.hidden) return;
      try {
        if (!ctx) {
          ctx = new AudioContext();
          bank = soundBank(ctx, runtime);
          if (document.querySelector(".home")) bank.menu();
        }
        if (ctx.state === "suspended") void ctx.resume().catch(() => {});
      } catch {
        /* Audio is optional on restricted devices; do not retain a failed context. */
        bank?.off(); bank = undefined;
        void ctx?.close().catch(() => {}); ctx = undefined;
      }
    };
    const visibility = () => {
      if (document.hidden) {
        bank?.samples.stopAll();
        void ctx?.suspend().catch(() => {});
      }
    };
    const feedback = (e: Event) => {
      if (!(e.target instanceof Element) || !e.target.closest("a,button,select")) return;
      if (e.type === "click") bank?.confirm();
      else bank?.select();
    };
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("click", feedback, true);
    window.addEventListener("focusin", feedback);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("click", feedback, true);
      window.removeEventListener("focusin", feedback);
      bank?.off();
      void ctx?.close().catch(() => {});
    };
  }, [runtime]);
  return null;
}

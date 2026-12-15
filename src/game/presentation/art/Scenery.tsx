"use client";
import { imageUrl } from "../art/assets";
import { useSettings } from "../settings/useSettings";
import { graphicsPlan } from "./visualLayout";
import { useLayoutEffect, useRef } from "react";
import { waterfront } from "./waterfront";

export function Scenery() {
  const ref = useRef<HTMLDivElement>(null);
  const {strip}=graphicsPlan(useSettings());
  useLayoutEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() => {
      if (!el.clientHeight) return;
      const height = el.clientWidth < el.clientHeight ? 350 : 280;
      const width = Math.min(1280,Math.max(8,8*Math.round(height * el.clientWidth / el.clientHeight / 8)));
      el.style.backgroundImage =
        "url(" + imageUrl("water-" + strip + "-" + width + "-" + height, () => waterfront(width, height, strip).toDataURL()) + ")";
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [strip]);
  return <div aria-hidden="true" ref={ref} className="scenery" />;
}

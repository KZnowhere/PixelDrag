"use client";
import { imageUrl } from "../art/assets";
import { useLayoutEffect, useRef } from "react";
import { waterfront } from "./waterfront";

export function Scenery() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() => {
      if (!el.clientHeight) return;
      const height = el.clientWidth < el.clientHeight ? 350 : 280;
      const width = Math.round((height * el.clientWidth) / el.clientHeight);
      el.style.backgroundImage =
        "url(" + imageUrl("water-" + width + "-" + height, () => waterfront(width, height).toDataURL()) + ")";
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <div aria-hidden="true" ref={ref} className="scenery" />;
}

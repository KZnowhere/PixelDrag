"use client";
import { imageUrl } from "../art/assets";
import { useLayoutEffect, useRef } from "react";
import { showcase, type Look } from "./car";
import { manifests } from "./manifest";
import { playableCatalog } from "../../domain/vehicles/availability";

export function Car({ id, look, driver = false }: { id: string; look?: Look; driver?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const m = playableCatalog.has(id) ? manifests[id] : undefined;
  useLayoutEffect(() => {
    if (!m || !ref.current) return;
    ref.current.style.backgroundImage =
      "url(" +
      imageUrl(m.assetId + JSON.stringify(look) + driver, () => showcase(m, look ?? {}, driver).toDataURL()) +
      ")";
  }, [m, look, driver]);
  if (!m) return null;
  return (
    <span
      ref={ref}
      className="sprite-car"
      data-sprite={m.assetId}
      aria-hidden="true"
      style={{
        aspectRatio: (m.width + 90) / (m.height + 78),
        width: (100 * (m.width + 90)) / m.width + "%",
        bottom: -12600 / m.width + "%",
        left: -4000 / m.width + "%",
      }}
    />
  );
}

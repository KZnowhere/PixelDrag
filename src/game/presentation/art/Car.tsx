"use client";
import { useSettings } from "../settings/useSettings";
import type {LightRig} from "./materials";
import { imageUrl } from "../art/assets";
import { useLayoutEffect, useRef } from "react";
import { showcase, type Look } from "./car";
import { manifests } from "./manifest";
import { graphicsPlan, resolveLook, showcaseKey } from "./visualLayout";
import { playableCatalog } from "../../domain/vehicles/availability";

export function Car({ id, look, driver = false, light=driver?"water":"garage" }: { id: string; look?: Look; driver?: boolean;light?:LightRig }) {
  const ref = useRef<HTMLSpanElement>(null);
  const {bay} = graphicsPlan(useSettings());
  const m = playableCatalog.has(id) ? manifests[id] : undefined;
  const resolved = m ? resolveLook(m,look) : undefined;
  const key = m && resolved ? showcaseKey(m,resolved,driver) : "";
  useLayoutEffect(() => {
    if (!m || !resolved || !ref.current) return;
    ref.current.style.backgroundImage =
      "url(" +
      imageUrl(light+bay+key, () => showcase(m, resolved, driver, bay, light).toDataURL()) +
      ")";
  }, [m, key, resolved, driver,light,bay]);
  if (!m) return null;
  return (
    <span
      ref={ref}
      className="sprite-car"
      data-sprite={m.assetId}
      data-visual-key={key}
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

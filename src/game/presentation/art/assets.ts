import { manifests } from "./manifest";
import { tracks } from "../../domain/racing/tracks";
import { parts } from "../../domain/store";
export const assets = Object.freeze({
  version: 1,
  vehicles: manifests,
  environments: ["waterfront", "workshop", "showroom", ...tracks.map((t) => "strip-" + t.id)],
  parts: parts.map((p) => "part-" + p.id),
  wheels: ["silver", "mesh", "ice", "rose"],
  audio: ["menu", "motor", "shift", "turbo", "rubber", "tree", "finish"],
  effects: ["slip", "exhaust", "lamps", "reflection"],
  ui: ["helmet", "wordmark", "icons"],
  fonts: ["Jersey", "Plex", "Barlow", "Thai"],
});
/** Bounded reuse across route changes. Do not retain live contexts or the game host. */
export function cache<T>(capacity: number) {
  const recent = new Map<string, T>();
  return (key: string, create: () => T) => {
    if (recent.has(key)) {
      const hit = recent.get(key)!;
      recent.delete(key);
      recent.set(key, hit);
      return hit;
    }
    const value = create();
    if (recent.size >= capacity) recent.delete(recent.keys().next().value!);
    recent.set(key, value);
    return value;
  };
}
export const imageUrl = cache<string>(18);

import { it, expect, vi } from "vitest";
import { assets, cache } from "./assets";
it("reuses generated assets and evicts the least recent", () => {
  const get = cache(2),
    create = vi.fn(() => ({}));
  const a = get("a", create);
  get("b", create);
  expect(get("a", create)).toBe(a);
  get("c", create);
  expect(get("a", create)).toBe(a);
  get("b", create);
  expect(create).toHaveBeenCalledTimes(4);
  expect(assets.environments).toHaveLength(9);
});

import { it, expect } from "vitest";
import { viewportPreset } from "./viewport";
it("selects different layouts for short and tall viewports of equal width", () => {
  expect(viewportPreset(844, 390)).toBe("landscape");
  expect(viewportPreset(844, 1140)).toBe("tablet-portrait");
  expect(viewportPreset(320, 568)).toBe("compact");
  expect(viewportPreset(3440, 1440)).toBe("ultrawide");
});

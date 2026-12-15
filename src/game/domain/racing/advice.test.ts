import { it, expect } from "vitest";
import { review } from "./advice";
import { fitted } from "../workshop";
const car = { ...fitted("kairo-d300-ec-2026"), revLimit: 7000, topGear: 6 };
const sample = {
  rpm: 7200,
  gear: 6,
  throttle: 1,
  frontTempC: 120,
  rearTempC: 30,
  accelerationMps2: 0.2,
  etMs: 9100,
};
const run = { samples: [sample], shifts: [], wheelspinMs: 2500, frontFraction: 0 };
it("uses the driven tires, gearing and launch measurements", () => {
  const tips = review(run, 10000, 600, car).join(" ");
  expect(tips).toContain("wheelspin");
  expect(tips).toContain("Top gear");
  expect(tips).toContain("Reaction");
  expect(tips).not.toContain("overheated");
  expect(review({ ...run, frontFraction: 0.5 }, 10000, 100, car).join(" ")).toContain(
    "Front tires overheated",
  );
});
it("avoids power advice without sustained full throttle evidence", () => {
  const samples = Array.from({ length: 10 }, (_, i) => ({ ...sample, rpm: 5600, etMs: 9100 + i * 100 }));
  expect(review({ ...run, samples }, 10000, 100, car).join(" ")).toContain("wheel power");
  expect(review({ ...run, samples: samples.slice(0, 2) }, 10000, 100, car).join(" ")).not.toContain(
    "wheel power",
  );
});

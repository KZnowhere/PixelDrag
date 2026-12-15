// From the repository root with Node 22, run CHROMIUM_PATH=/usr/bin/chromium node scripts/export-d300.mjs.
// This exports the factory raster and historical documentation samples, not selectable builds.
// It never approves a package or edits its reviews.
import { chromium } from "@playwright/test";
import { buildSync } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const bundle = buildSync({
  write: false, bundle: true,
  define: { "process.env.NODE_ENV": '"test"' },
  stdin: { resolveDir: process.cwd(), contents: `
    import { body, axleWheel, bodyOffset } from "./src/game/presentation/art/car.ts";
    import { pickupGlass } from "./src/game/presentation/art/d300";
    import { brush, surface } from "./src/game/presentation/art/pixels";
    import { manifests } from "./src/game/presentation/art/manifest";
    import { kairoId, kairoPackage } from "./src/game/content/vehicles/diesel-truck/kairo-d300-ec-2026";
    import { acquire, appearance } from "./src/game/domain/store";
    import { createCatalogAvailability } from "./src/game/domain/vehicles/availability";
    import { emptyProgression } from "./src/game/domain/progression";
    import { historicalLoadouts, materializeHistoricalLoadout } from "./src/game/domain/vehicles/historicalLoadouts.testSupport";
    const m = manifests[kairoId], garage = acquire(emptyProgression(), "sample", kairoId, createCatalogAvailability([kairoId]));
    const looks = historicalLoadouts.map(recipe => appearance(materializeHistoricalLoadout(garage, "sample", recipe).car));
    const master = () => surface(384, 160);
    const x = 66, y = 39;
    const bodyLayer = look => {
      const ctx = master();
      ctx.drawImage(body(m, look), x - 32, y - 12);
      return ctx;
    };
    // Changing the palette identifies the exact painted clusters including shaded edges.
    const shell = bodyLayer(looks[0]), contrast = bodyLayer({paint: 4});
    const mask = master(), glass = master(), pixels = c => c.getImageData(0, 0, 384, 160);
    const a = pixels(shell), b = pixels(contrast);
    for (let i = 0; i < a.data.length; i += 4) {
      if (a.data[i] === b.data[i] && a.data[i+1] === b.data[i+1] && a.data[i+2] === b.data[i+2]) a.data[i+3] = 0;
      else a.data[i+2] = a.data[i+1] = a.data[i];
    }
    mask.putImageData(a, 0, 0);
    glass.translate(x, y);
    pickupGlass(brush(glass), false);
    const sheet = surface(768, 320);
    const samples = looks.map((look, index) => {
      const ctx = master(), offset = bodyOffset(m, look);
      for (const wheel of [m.front, m.rear])
        brush(ctx).oval("#101620", x + wheel.center.x, y + wheel.center.y + offset, wheel.radius);
      ctx.drawImage(bodyLayer(look).canvas, 0, offset);
      for (const name of ["front", "rear"]) {
        const { center, radius } = m[name];
        ctx.drawImage(axleWheel(m, name, 1, look), x + center.x - radius, y + center.y - radius);
      }
      sheet.drawImage(ctx.canvas, index % 2 * 384, Math.floor(index / 2) * 160);
      return ctx.canvas;
    });
    const canvases = {
      body: shell.canvas, "paint-mask": mask.canvas, windows: glass.canvas,
      "front-wheel": axleWheel(m, "front", 1, looks[0]), "rear-wheel": axleWheel(m, "rear", 1, looks[0]),
      thumbnail: samples[0], sheet: sheet.canvas,
    };
    const png = {};
    for (const [key, canvas] of Object.entries(canvases)) {
      const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      if (!data.some((n, i) => i % 4 === 3 && n === 255) || data.some((n, i) => i % 4 === 3 && n > 0 && n < 255))
        throw Error("Invalid sprite coverage: " + key);
      png[key] = canvas.toDataURL().split(",")[1];
    }
    window.exported = { png, m, path: kairoPackage.visual.manifestPath, audio: kairoPackage.audioProfileId, origin: { x, y } };
  ` },
});
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  page.on("pageerror", e => console.error(e));
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const { png, m, path, audio, origin } = await page.evaluate(() => window.exported);
  const files = [], dir = path.slice(0, path.lastIndexOf("/") + 1);
  function asset(role, name) {
    const path = dir + name;
    files.push({ role, path, sha256: createHash("sha256").update(readFileSync("public/" + path)).digest("hex") });
  }
  for (const [role, bytes] of Object.entries(png)) {
    const file = role === "sheet" ? "docs/kairo-d300.png" : "public/" + dir + role + ".png";
    writeFileSync(file, Buffer.from(bytes, "base64"));
    if (role !== "sheet") asset(role, role + ".png");
  }
  asset("audio", audio + ".json");
  const manifest = {
    schemaVersion: 1, vehicleId: m.vehicleId, assetId: m.assetId, files,
    grid: { width: 384, height: 160, pixelsPerMetre: m.ppm, origin, baseline: m.height },
    front: m.front, rear: m.rear, pivot: m.pivot, attachments: m.attachments,
  };
  writeFileSync("public/" + path, JSON.stringify(manifest, null, 2) + "\n");
} finally {
  await browser.close();
}

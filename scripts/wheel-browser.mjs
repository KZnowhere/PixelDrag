import { chromium } from "@playwright/test";
import { buildSync } from "esbuild";

// Bundle the same TypeScript raster functions that the game calls. No external images.
export async function withWheelArt(source, run) {
  const bundle = buildSync({ bundle: true, write: false,
    resolveExtensions: [".ts", ".tsx", ".js", ".json"],
    define: { "process.env.NODE_ENV": '"test"' },
    stdin: { resolveDir: process.cwd(), contents: source },
  });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    return await run(page);
  } finally { await browser.close(); }
}

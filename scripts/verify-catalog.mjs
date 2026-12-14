// Local-only regression runner. Does not use GitHub Actions or deploy.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const npm = process.env.npm_execpath;
if (!npm || !existsSync(npm)) {
  console.error("Run through npm: npm run test:catalog:full");
  process.exit(1);
}
if (Number(process.versions.node.split(".")[0]) !== 22) {
  console.error("PixelDrag requires Node.js 22.x");
  process.exit(1);
}
if (!existsSync(new URL("../node_modules/typescript/package.json", import.meta.url))) {
  console.error("Install locked dependencies first: npm ci");
  process.exit(1);
}
const env = { ...process.env, PIXELDRAG_FIXTURE_BUILD: "0", NEXT_PUBLIC_PIXELDRAG_TEST_FIXTURES: "0" };
// Don't inherit a fixture environment or redirect verification to an external server.
for (const key of ["NODE_ENV", "CATALOG_URL", "E2E_URL", "VISUAL_URL"]) delete env[key];
const results = [];
function run(label, script) {
  console.log("\n=== " + label + " ===");
  const started = Date.now();
  const result = spawnSync(process.execPath, [npm, "run", script], { cwd: root, env, stdio: "inherit" });
  const passed = result.status === 0 && !result.error;
  results.push({ check: label, status: passed ? "PASS" : "FAIL", seconds: ((Date.now() - started) / 1000).toFixed(1) });
  if (result.error) console.error(result.error.message);
  return passed;
}
run("Catalog smoke (isolated)", "test:catalog:smoke");
run("Lint", "lint");
run("TypeScript", "typecheck");
run("All unit and integration tests", "test");
run("Release evidence files", "validate:vehicle-releases");
const built = run("Production build", "build");
if (built) {
  run("Production catalog browser tests", "test:e2e:catalog");
} else {
  results.push({ check: "Production catalog browser tests", status: "BLOCKED by production build", seconds: "-" });
}
// Fixture servers build independently in .next-fixtures on their own ports.
run("Fixture gameplay browser tests", "test:e2e:fixtures");
run("Fixture visual regression", "test:visual");
console.table(results);
if (results.some(r => r.status !== "PASS")) {
  console.error("Full catalog regression is NOT verified. Do not merge or release.");
  process.exitCode = 1;
} else {
  console.log("All local regression commands passed. Physical device and individual vehicle release checks remain separate.");
}

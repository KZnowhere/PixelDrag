import { spawnSync } from "node:child_process";
// Preview-only diagnostics. Keep the standard production build path unchanged.
// Report each check independently; a successful build is not a regression pass.
const onBranch = process.env.VERCEL_ENV === "preview" &&
  process.env.VERCEL_GIT_COMMIT_REF === "feat/post-race-cinematic";
const checks = [["lint", ["run", "lint"]], ["typecheck", ["run", "typecheck"]], ["vitest", ["test"]]];
if (onBranch || process.argv.includes("--verify")) {
  for (const [name, args] of checks) {
    console.log("[FL08] START " + name);
    const env = name === "vitest" ? {...process.env,NODE_ENV:"test"} : process.env;
    const result = spawnSync("npm", args, { stdio: "inherit", timeout: 480000, env });
    console.log("[FL08] " + name + " " + (result.status === 0 ? "PASS" : "FAIL") + " exit=" + result.status);
    if (result.error) console.error("[FL08] " + name + ": " + result.error.message);
  }
} else console.log("[FL08] regression diagnostics skipped outside requested preview branch");
const build = spawnSync("npm", ["run","build"], { stdio:"inherit", env:process.env });
process.exitCode = build.status ?? 1;

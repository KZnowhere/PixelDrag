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
// CP08: run diagnostics in the requested preview only. Failed tests remain release blockers,
// but do not suppress a buildable QA preview. Production and FL08 behavior are unchanged.
if (process.env.VERCEL_ENV === "preview" &&
    process.env.VERCEL_GIT_COMMIT_REF === "feat/cosmetic-mechanical-parts-separation") {
  const cpChecks = [
    ["preservation", ["run","test:catalog:smoke"]],
    ["lint", ["run","lint"]],
    ["typecheck", ["run","typecheck"]],
    ["cosmetic-integration", ["run","test:cosmetics"]],
    ["full-vitest", ["test"]],
  ];
  const results = [];
  for (const [name,args] of cpChecks) {
    console.log("[CP08] START " + name);
    const env = {...process.env, PIXELDRAG_FIXTURE_BUILD:"0", NEXT_PUBLIC_PIXELDRAG_TEST_FIXTURES:"0"};
    delete env.NODE_ENV;
    const result = spawnSync("npm",args,{stdio:"inherit",timeout:240000,env});
    const status = result.status === 0 && !result.error ? "PASS" : "FAIL";
    results.push({name,status,exit:result.status});
    console.log("[CP08] " + name + " " + status + " exit=" + result.status);
    if (result.error) console.error("[CP08] " + result.error.message);
  }
  console.log("[CP08] RESULT " + JSON.stringify(results));
  if (results.some(r=>r.status !== "PASS")) console.error("[CP08] REGRESSION NOT VERIFIED — keep PR Draft");
}
const build = spawnSync("npm", ["run","build"], { stdio:"inherit", env:process.env });
process.exitCode = build.status ?? 1;

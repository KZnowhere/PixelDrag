# Implementation log

## KB01 · Reference library and existing body audit

The initial inspection used the merged PR #18 on main, 7235c2d. The original FR08 report recorded incomplete browser coverage. This check used the production server from that tree on port 3291 with distinct directories for each Playwright run. See [mounts](mounts.md), [source access](reference-library.md), [baseline hashes](factory.json), [legacy changes](legacy.png) and [audit](README.md).

* Node 22, local lint and type checking passed. All 866 tests in 119 files passed. Cleanup passed 1/1 and catalog smoke passed 18/18. The release prebuild and Next production build passed. The first-load estimates were 207 kB for the garage, 206 kB for the shop and 201 kB for play.
* The initial visual run passed three cases. Four galleries had stale images after the factory-only UI change. Reviewed the actual desktop, phone, tablet and landscape outputs before replacing 16 affected garage, dealership, customization and build snapshots. The rerun passed 7/7, including the 22 viewport sweep and identical time slips. No threshold changes.
* Catalog passed 56/57 initially. The WebKit drive conversion and race exceeded 110 seconds of wall time in the software renderer. Matched the existing 420-second WebKit race budget and reran that case successfully in 2.1 minutes. The test retains the original simulated duration, configuration, wallet, staging, finish and history checks.
* The 97-file preservation inventory and the nine new factory image checks passed. The restricted proxy blocked all supplied research websites. The three supplied photos, the local artwork and the game geometry are the observed sources.
* Deployment is disabled for this branch in vercel.json. Intermediate commits stay local. The sole PR workflow listens to PRs and pushes to main. The final tip must retain the skip directive.
* Gameplay passed 46 cases with the three pre-existing Chromium-protocol cases skipped on WebKit. Those interactions ran on Chromium. No outstanding failed browser case remains on the FR merge. The FR08 verification gap is closed locally. No separate FR deployment was made.

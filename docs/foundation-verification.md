# Phase 01 — Foundation release gate

## Automated gate (required on the latest PR head)
- Committed package-lock.json; clean npm ci on Node 22.
- ESLint, strict TypeScript, all Vitest tests, production build.
- Playwright desktop Chromium and emulated mobile Chromium/WebKit; no unexpected failures, screenshots/traces retained on failures.
- IndexedDB migration, persistence, corruption recovery and concurrent-tab tests use real browser storage in isolated contexts. Storage denial is injected, not a real quota-exhaustion measurement.
- Browser report and CI run linked in PR #1.

## Manual/device verification (not automatically certified)
Record device, OS/browser/version, date, commit, observed result and evidence. Do not mark passed without execution.

| Check | Procedure | Acceptance |
|---|---|---|
| Native mobile touch | Android Chrome and iOS Safari, hold throttle and clutch together, release one, cancel via system gesture | Independent held states; no stuck pedals |
| Browser focus | Alt-tab, change tabs, return; test pause-on-blur on/off | Inputs clear; no hidden-time catch-up; pause follows preference |
| Audio | Test music/effects at 0/50/100% master and channel volume, mute, navigate away | Audible level follows gain; mute silent; no ongoing tone |
| FPS | Play in 30/60/unlimited modes, measure rendered frames over a stable 10-second period with browser performance tools | Cap respected within practical device tolerance; simulation tick rate unchanged when device keeps up |
| Resource lifecycle | Repeat Play/Garage transitions 30 times and sample heap after GC; leave prototype running 15 min | No accumulating canvases/listeners or sustained unexplained heap growth |
| Local saves | Create profile, change settings, wait for saved indicator, close/reopen browser; import/export backup | Same UUID, stats and preferences; valid backup restores |
| Storage constraints | Private mode/storage denial, interrupted write, cleared site data | Explicit warning; no silent overwrite; exported backup recoverable |
| Responsive | Small portrait and landscape screens, keyboard-only navigation and zoom | No horizontal overflow, reachable controls and visible focus |

## Deferred work
No gameplay simulation, career, economy, production sprites or full localization in Phase 01. Browser emulation is not certification on physical devices. Do not merge, deploy or start Phase 02 until the foundation gate is reviewed.

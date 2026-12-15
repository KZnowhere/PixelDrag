# PVR04 — AI, career, tournament and rewards (partial verification)

Baseline: 30b14b82e02777b6be38a71fad7b78e658a089fa.

- Removed all eleven hardcoded vehicle IDs from AI difficulty pools. Difficulty now filters the supplied availability, preserving seven skill profiles, reward weights and conversion budgets.
- Removed seven historical chassis fields from career rivals. Rival IDs, roles, seed, order, race distance and first-win prizes remain unchanged; model selection derives from eligible catalog. Released Kairo career opponents may select stock or explicitly compatible configurations within budget and use existing real upgrade and tuning rules.
- Unavailable explicit AI configurations are excluded before mechanical resolution. Existing fixture/dependency injection remains until PVR07, so this is not yet full removal from test mode.
- Cup generation uses a stable sorted eligible stock pool with seven independently seeded drivers, allowing repeated model IDs. Existing class/fuel/drive restrictions and V2 saved bracket format remain unchanged. No new build schema was introduced; cup entrants still use stock hardware. Mixed upgraded cup builds require a separate consistent qualifying/live race and persistence policy; no hidden speed boosts or invalid class entries were added.
- Archived Arc blueprint entitlement is retained as historical unlock/claim flags, but new grants and all redemptions are disabled even in fixture mode. Daily/monthly and race/career/cup prize rules are unchanged. Removed active Arc reward UI; no compensation, refund or substitute car.
- Added/updated tests for released Kairo career, compatibility and budget, independent cup seeds, retired model exclusion and retained blueprint. Existing tests that assumed old fixture difficulty pools and new Arc grants updated. Remaining old fixture paths require PVR07.

## Verification

Remote source/tree only. Local checkout and tests not available in this environment (prior DNS blocker); typecheck, lint, unit, E2E and build not executed. No PR, CI or Preview requested. No vehicle asset or release report modifications. Do not mark PVR04 fully verified before local regression.

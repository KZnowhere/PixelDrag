# FR04 — Garage & Dealership UI Refactor

Production Garage already lost the retired preset selector in FR03. FR04 completes the user-facing separation: dealership header explicitly labels Factory Stock, purchase review states that no aftermarket parts are included, and dealership Specs show only canonical stock values without comparing against an owned modified car. The owned vehicle still opens Garage with its existing appearance. Garage Overview provides a direct Inventory link; existing Parts, Cosmetics, Tune, Hub, and cup restrictions are preserved. New labels use the existing English/Thai translation system. Obsolete complete-build dialog CSS is removed; shared four-tab shop styling stays intact.

README and Kairo technical guide now describe factory-only acquisition and individual customization; historical art and benchmark tables are labeled as historical, with the removed production recipe link redirected to test-only loadouts. No new complete-build option, cosmetic part, asset, price, or save migration added.

Added browser regression coverage for factory-only purchase review, direct Inventory link, modified owned car vs factory showroom, return to owned appearance, no second purchase, retired route fallback and Tune access. Existing visual screenshots may need review because dealership header and Overview navigation changed. Do not update baselines without actual captures.

Verification: targeted source inspection; local git ls-remote failed DNS (github.com), so lint, typecheck, build and browser/visual tests have not run. Existing FR02/FR03 verification is also pending. Keep Draft PR #18, [skip ci], Vercel Preview disabled through FR07. No merge/deploy.

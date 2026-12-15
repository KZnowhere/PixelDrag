# CW01 — Cosmetic wheel catalog

Historical checkpoint. For the integrated collection, see the [art and usage guide](wheels/README.md) and [CW08 release review](wheels/verification.md).

Base `d77ff61` on `main`, after the parts separation work in PR #14. This milestone covers catalog definitions and read-only state. Artwork, finish palettes, rendering, purchases, save changes and player controls remain outside CW01.

## Audit

A case-insensitive search of tracked source, documentation and filenames at the base revision found no prior branded proposal, 25-model collection or existing `wheel_01` through `wheel_06` IDs. There was no proposal content to delete. The released vehicle assets, free style indexes, saved overrides and 47 existing shop items remain intact.

- The functional `Wheels` parts `gold`, `snow` and `rose` affect drivetrain inertia. Their original slot and mechanical effects must remain intact.
- `Tires` and `Front tires` select performance compounds. A visual rim must never occupy either slot.
- The previous effective-slot rule sent every cosmetic to `Exhaust tip`. It now remaps only cosmetic exhaust entries. The new `Wheel appearance` slot can coexist with the tip, header, hardware wheels and split tires.
- The shared registry previously allowed hyphenated IDs and one cosmetic binding. It now reserves the two-digit `wheel_NN` form for cosmetic rims and rejects mechanical classifications, mismatched slots, invalid prices and extra source fields.

## Catalog contract

[Wheel definitions](../src/game/domain/parts/wheels.ts) supply the five existing registry fields and a separate frozen description of each rim. All six share the twelve requested finish IDs. Price is provisionally 300 credits per design, within the existing 290–360 wheel range. There is no price variation by finish.

| ID | Spoke groups | Profile | Default finish |
| --- | --- | --- | --- |
| `wheel_01` | 6 × 1 | Thick | Bronze |
| `wheel_02` | 10 × 1 | Slim | Bronze |
| `wheel_03` | 10 × 1 | Sculpted | Gunmetal |
| `wheel_04` | 5 × 1 | Concave | Satin black |
| `wheel_05` | 6 × 2 | Rounded pairs | Racing silver |
| `wheel_06` | 10 × 1 | Ultra-slim | Titanium silver |

The five-spoke direction is provisional. Its exact reference is unverified and the entry can be revised independently. Image and thumbnail keys identify future asset roles only. There are no image requests or placeholder sprites. Fitment specifies the existing front and rear visual anchors at 1× rim diameter with a centered pivot. No physical dimensions enter the catalog.

[Store](../src/game/domain/store.ts) builds one registry with 53 entries, including 46 performance parts and seven cosmetics. Its released list still authorizes only the original 47 items for sale and persisted installation. This prevents players from spending credits on unfinished assets. `wheelOptions` derives ownership from the profile's existing inventory quantities and equipped state from the selected owned vehicle's installed IDs. An absent selection shows no equipped rims. No parallel inventory, ledger, equipment storage or migration was added.

The existing performance projection filters cosmetics before calibration, tuning, rating and cup locking. [CW01 tests](../src/game/domain/parts/wheels.test.ts) compare stock and upgraded D300 configurations with each rim in a synthetic in-memory draft. They check calibrated setups, tuning ranges, mechanical keys, cached ratings, cup eligibility, locks and preservation of the existing appearance. They also check read-only inventory and vehicle state, malformed definitions and rejection of premature saved installations. No claim is made about rendered appearance, wheel-specific race timing, rewards or end-to-end purchase and save flows.

## Local verification


Executed on Node 22.24.0 using the project's locked dependencies. Results overlap across commands.

| Command | Local result |
| --- | --- |
| `npm run test:cosmetics` before CW01 | 87 passed in 12 files |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm run test:cosmetics` after CW01 | 97 passed in 13 files, including 10 new wheel cases |
| `npm test` | 844 passed in 104 files |
| `npm run build` | Passed, including five vehicle release checks and 9/9 static pages |

Next.js warned that its ESLint plugin was absent from the existing ESLint configuration. No ESLint rules were changed. Browser and visual QA were not run for this domain-only change.

## Delivery controls

Keep the collection in one draft PR. Use `[skip ci]` on branch commits. The branch-specific `git.deploymentEnabled` entry is false for `feat/unbranded-cosmetic-wheels`; a local comparison to the base configuration confirmed that all other Vercel settings are unchanged. Leave preview generation off until CW08. Stop after CW01 pending explicit instruction.

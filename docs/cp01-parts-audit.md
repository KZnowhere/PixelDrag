# CP01 — Existing Parts Audit & Classification

Baseline: `83651add3f4a908f63f462b531065a9b334c4aa3` (main). Static read-only audit. No gameplay implementation, part reclassification at runtime, balance changes, asset generation or save migration in CP01.

## Preservation inventory

The machine-readable [preservation manifest](./cp01-parts-preservation.json) records every current store part with stable ID, price, slot, display stat, current mechanical effect, visual binding, compatibility, and persistent references. Source data was extracted from store.ts and dieselParts.ts, not from an earlier proposal. It also records all style indexes, engine/transmission IDs, conversion costs, four Kairo reference recipes, asset manifest and source blob fingerprints. The main branch now contains RELEASED Kairo D300; retain its content, release evidence and real assets.

| Registry | Count |
|---|---:|
| Shared store parts | 35 |
| Diesel / front-tire additions | 12 |
| Total store parts | 47 |
| Cosmetic | 1 |
| Mechanical only | 37 |
| Functional (mechanical + explicit visual binding) | 9 |
| Current equipment slots | 29 |
| Generic style fields | 8 |
| Kairo style fields (includes generic) | 15 |
| Engines | 6 |
| Transmissions | 9 |
| Conversion components (separate namespace) | 10 |

Functional is a mechanical subtype, not a third economy. Counts reflect current code, not a claim that every effect has been dynamically calibrated. Springs and brakes remain mechanical even when their physical motion is visualized by telemetry; only direct installed-part appearance bindings are counted functional here.

### COSMETIC

| ID | Slot | Credits | Current behavior |
|---|---|---:|---|
| `titanium` | Exhaust | 250 | None found in mechanical consumers; visual: pipe=1 via Exhaust slot |

### FUNCTIONAL

| ID | Slot | Credits | Current behavior |
|---|---|---:|---|
| `sport` | Tires | 360 | Sport compound on both axles unless split tires; rear on split chassis; visual: compound |
| `radial` | Tires | 700 | Radial compound on both axles unless split tires; rear on split chassis; visual: compound |
| `slick` | Tires | 940 | Slick compound on both axles unless split tires; rear on split chassis; visual: compound |
| `gold` | Wheels | 290 | Drivetrain inertia x0.95; visual: wheel=1 |
| `snow` | Wheels | 360 | Drivetrain inertia x0.90; visual: wheel=2 |
| `rose` | Wheels | 320 | Drivetrain inertia x0.93; visual: wheel=3 |
| `header` | Exhaust | 530 | Midrange torque curve x(1+0.04*sin(pi*speed)); visual: pipe=1 via Exhaust slot |
| `front-sport` | Front tires | 210 | Front sport compound; visual: frontCompound=3 |
| `front-radial` | Front tires | 420 | Front radial compound; visual: frontCompound=1 |

### MECHANICAL

| ID | Slot | Credits | Current behavior |
|---|---|---:|---|
| `rally` | Springs | 450 | Spring rate 70000 N/m |
| `circuit` | Springs | 820 | Spring rate 85000 N/m |
| `bore` | Block | 1650 | Displacement and torque curve x1.06 |
| `alloy` | Pistons | 480 | Engine inertia x0.92 |
| `rods` | Rods | 640 | Engine inertia x0.95 |
| `crank` | Crank | 720 | Engine inertia x0.88 |
| `cam` | Cam | 590 | RPM-dependent torque curve x(0.92+0.17*speed) |
| `port` | Head | 840 | Torque flow x1.04 |
| `valve` | Valves | 340 | Engine friction x0.85 |
| `turbo` | Induction | 1450 | Induction changes to quick-vane diesel or sequential petrol; boost from turboSpec |
| `blower` | Induction | 1570 | Supercharged, max boost 45000 Pa |
| `cooler` | Charge | 600 | Volumetric efficiency x1.07 |
| `jets` | Fuel | 390 | Throttle time x0.8 |
| `pump` | Pump | 490 | Petrol high-RPM torque curve; injected diesel pump 19 g/s |
| `ecu` | ECU | 670 | Throttle time x0.82 |
| `rad` | Cooling | 600 | Cooling factor x1.6 |
| `clutch` | Clutch | 800 | Shift time x0.82 |
| `stall` | Converter | 850 | Stall multiplier +0.25 |
| `lsd` | Differential | 710 | Limited-slip differential, efficiency x0.996, tuning default |
| `shaft` | Shaft | 590 | Mass -3 kg and drive inertia x0.82 |
| `axles` | Axles | 650 | Mass +2 kg; axle capacity x1.2 |
| `case` | Transfer | 820 | Drive efficiency x1.03 |
| `discs` | Brakes | 710 | Max brake torque 8200 Nm |
| `strip` | Mass | 500 | Mass -45 kg |
| `n2o` | Nitrous | 1250 | Mass +9 kg; runtime spray gated up to 240 ticks; tune support |
| `lock` | Launch | 300 | Runtime auxiliary input holds front axle during burnout |
| `trans` | Launch | 760 | Runtime auxiliary input holds rear axle with brake during staging |
| `kd-vgt` | Induction | 1550 | Quick-vane turbo, max boost 205000 Pa |
| `kd-big` | Induction | 3100 | Turbocharged, max boost 335000 Pa |
| `kd-compound` | Induction | 5800 | Compound turbo, max boost 500000 Pa |
| `kd-fuel` | Fuel | 860 | Injection dose 185 mg |
| `kd-rail` | Fuel | 2600 | Injection dose 315 mg |
| `kd-pump` | Pump | 1790 | Pump flow 38 g/s |
| `kd-ice` | Charge | 1700 | Volumetric efficiency x1.19 |
| `kd-inlet` | Intake | 810 | Volumetric efficiency x1.12 |
| `kd-clutch` | Clutch | 1450 | Capacity 1100 Nm, coupling 18 Nm s, shift time x0.67 |
| `kd-leaf` | Springs | 950 | Spring rate 56000 N/m |

## Existing visual-only options

Garage style is a free numeric-index configuration, not purchased inventory. Preserve indices and model-specific meanings, including zero/default values. Kairo custom color is an integer with a palette sentinel; do not assume it is a simple RGB integer without preserving current semantics. Existing wheels/pipe style selections are overridden by installed parts. Ride height is a mechanical tune (changes CG height), not cosmetic. Tire compound/frontCompound are derived from fitted tires. A wing, carbon-look hood, cage, wheelie bar and parachute in style currently have no defined aerodynamic, mass, safety or braking effect. Do not invent one or convert them into hardware. Rim offset currently changes visual radius only; do not add physical wheel geometry changes. Window tint, individual bumpers, custom decals and other previously proposed shop items must be checked against actual implemented options; anchors alone are not equippable items. No new asset in CP01.

## Coupling findings / implementation constraints

1. **Wheels:** gold/snow/rose change drive inertia (0.95/0.90/0.93) and wheel look. Preserve all three as functional, even if names look cosmetic. Introduce a separate decorative rim appearance slot without changing legacy hardware effects. Preserve current visual precedence for old saves; explicit new overrides require fitment checks.
2. **Exhaust:** titanium is visual-only; header changes midrange torque and shares the current Exhaust slot. Both currently force pipe=1. Split cosmetic tip and mechanical header in CP04; legacy installations remain valid, no auto-grant or price change, allow coexistence only with explicit visual precedence.
3. **Tires:** sport/radial/slick/front-sport/front-radial affect grip and direct compound render. Preserve split-axle compatibility and original tire radii. Cosmetic wheels must not overwrite physical compound or tire radius.
4. **Runtime:** updateGarage parses progression and resets transient state; publish rebuilds calibrated setup on progression identity changes. CP03 should compare mechanical projection and avoid rebuilding on cosmetic-only changes; maintain paused/pending-race/archive guards. Performance rating already caches serialized calibrated setup and excludes style by construction, but fitted enters its modifier branch for any installed item, including titanium. Test semantic equality and cache reuse instead of assuming equality from current code.
5. **Competition:** Stock Cup currently rejects any installed ID, and buildLock serializes all installed IDs, so titanium wrongly changes stock eligibility and lock. Existing style is excluded from lock. CP07 must version/validate legacy locks against original canonical representation, migrate without cancelling/refunding or weakening mechanical restrictions. Do not silently invalidate a paid cup.
6. **Inventory/transactions:** shared parts[] includes all types. installed(), toggle(), quantity(), reserved(), validateInstalled() use shared slot and ownership. Garage style applies without a debit; shop uses partPurchase/partSale ledger and item ID. Keep free appearance options free until an explicitly authorized economy change; preserve reserved quantities, transaction retry and same-wallet protection.
7. **Conversion:** conversion component keys (including ecu and axles) are a separate namespace from shop parts; do not collapse or duplicate them. Preserve engine/transmission swap prices, layout fitment and paid reusable kits.
8. **Recipes:** Kairo presets combine installed mechanical/functional parts, tune and style. Preserve four recipes and their IDs/price behavior. Existing SavedBuild stores configuration only; it is not a full cosmetic/loadout snapshot. Any extension must be backward compatible.
9. **Saves:** SaveDocument v2 / PlayerProgression v1 / pixeldrag-profiles-v1. Archive protection currently compares exact archived vehicle, build and preset records. Prefer derived typed classification over a destructive schema rewrite; if schema changes later, verify old current+backup/import/recovery, immutable archive and pending race settlement before activation. Unknown installed IDs currently reject, rather than silently deleting. Inventory rows use string references; do not silently drop historical unknown rows.
10. **AI:** candidate parts are existing mechanical/functional IDs. Maintain budget and seed. Cosmetic randomness must use a separate stream and never change driver physics.
11. **Assets:** Kairo asset manifest includes six PNG roles and audio descriptor, plus anchors and grid. Existing procedural generic and Kairo art renderer remain intact. Blob fingerprints are repository identifiers, not newly verified binary contents; do not rewrite release hashes without actual evidence. CP06 is Codex graphics work.

## Next milestones / gates

- CP02: add typed classification and cosmetic definitions/projection. Preserve all 47 IDs/prices and exact legacy behavior.
- CP03: isolate mechanical effects, compare deterministic setups/benchmarks and avoid cosmetic rebuild.
- CP04: split slots and logical inventory views; preserve shared wallet.
- CP05: dedicated shop/garage UI; previews do not persist.
- CP06: Codex modular visual integration, preserve existing graphics and model anchors.
- CP07: backward-compatible save/ledger/lock migration and recovery.
- CP08: compare full preservation manifest; run lint/typecheck/unit/build/E2E/visual, deterministic mechanical parity at all three distances; restore Vercel branch preview eligibility only at CP08, not earlier.

## Verification

Static extraction: 35 + 12 = 47 unique part IDs, all classified exactly once; 8 generic and 15 Kairo style keys; six engines, nine transmissions, ten conversion keys; four Kairo recipes reference only existing parts. Pinned source and asset path/blob audit, no asset decoding or runtime test performed. No production application source files changed. Local full suite not run for this documentation-only milestone. GitHub Actions disabled by commit marker; automatic Vercel previews disabled for this exact branch via vercel.json from the first branch commit, preserving the existing buildCommand and other branches. Remove the branch-specific rule when reaching CP08, with no production deployment or merge without authorization.

# PVR02 — package-only registry foundation (partial)

Baseline: main@af76eae90f8e5245f46e35280548b6503d55bf98.

- Extracted five reusable engines and seven transmissions from the prototype chassis container without changing component values or IDs.
- Introduced a package-only registry; production availability resolves through it. The current content package is Kairo D300.
- Empty registries are now supported; added regression tests for package-only isolation and stock/build equivalence.
- The legacy combined resolver, chassis definitions, fixture selection and old defaults remain temporarily intact: removing them now would invalidate legacy save parsing, cup locks and dependent tests. They must be deleted as part of the coordinated PVR migration, not moved into a permanent hidden catalog.
- Local Git checkout is blocked by DNS (github.com), so lint, typecheck, unit, build and E2E are not executed. Do not mark this milestone completed.
- No PR or CI/preview requested. Branch-specific Vercel Git deployment disabled until final verification. Restore intended branch preview behavior only at the authorized final milestone.

# P06.1 — Profile, Persistence & Transaction Foundation

Baseline PR #7 merged at 2d18741a; AI08 CI 49097659790 passed (487 unit, 32 browser, one expected skip). One Draft PR #8, sequential milestones.

## F09 — Profile Repository
Storage-independent repository contract with read/get/create/save; versioned envelope (version 1) containing existing version 2 SaveDocuments, canonical UUIDs, per-profile current/backup, immutable validated snapshots and whole-document optimistic revision. Explicit create vs update prevents accidental overwrite, identity mismatch rejects, no-op same-document save avoids revision churn. Provider must atomically compare revision and replace entire envelope, including across writers. Repository checks before commit but does not claim browser atomicity. Only null represents missing data; malformed data/read errors reject. Legacy payloads require F12. Tests use an in-memory CAS test double; live IndexedDB v2, save manager, single profile UI and existing 10,000 starting credits remain unchanged. F09 does not yet switch profiles, persist this repository to browser storage, migrate saves, alter balances, or introduce transactions.

## Planned milestones
F10 multiple local profiles and safe active-profile switching; F11 LocalStorage SaveProvider with coordinated atomic document commits and conflict handling; F12 non-destructive legacy IndexedDB migration and recovery; F13 progression schema (owned vehicles, parts, builds, tuning, race history, records, achievements, unlocks and metadata); E01 economy service, preserve existing balances and target 15,000 cash for new profiles; E02 idempotent transaction processing; F14 complete regression and recovery testing. No backend, cloud sync, gameplay purchases or rewards in F09. Latest CI required before F10.

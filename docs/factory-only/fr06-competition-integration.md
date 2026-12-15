# FR06 — AI, Career & Tournament Integration

## Static findings

Compared FR05 head 56fd29390a94ca06e782efef4869f5efe327424c against the FR01 base e9fd90557494d9198b56eeb20e0f848ef8639e83. All 16 inspected competition modules are absent from the branch changed-file list and contain no imports/references to kairoBuilds, planKairoBuild, ReferenceBuilds or historicalLoadouts. Inspection includes application AI calibration, participant, opponent, difficultyOpponent, match, runtime, bracket; domain AI build, archetypes, difficulty, opponents; career, cup, performance, settlement and cupLock.

No production competition changes are necessary. Ordinary AI selects released factory configurations or approved conversion configurations and fits individual compatible parts using existing equipment slots, tuning and budgets. Seven levels retain existing driver policies, budgets (0, 1000, 2500, 5000, 8000, 12000, 20000) and reward weights. The conversion configurations are fitment evidence, not purchasable full builds. Career rivals retain all seven IDs, distances, seeds and bonuses. Fixed cup opponents continue to use stock mechanics and seeded driver skill; no new opponent build or extra chassis is introduced. Player rating uses mechanical configuration, fitted performance IDs and tune, never free trim or cosmetic parts.

All eleven cup definitions, fees, prizes, eligibility rules and three rounds remain unchanged. Ineligible opponent pools remain empty (e.g. FWD/AWD stock entrants with only the released RWD D300); do not silently relax eligibility or turn an AI conversion into a new vehicle definition. An eligible modified player does not imply the corresponding cup has eligible stock opponents.

## Added regression coverage

factoryOnlyCompetition.test.ts checks all seven AI levels for deterministic selection, exact installed-part spend, compatibility and reconstruction via ordinary part operations; all seven career invitations and single-payment bonuses on a manually upgraded truck; cosmetic isolation from performance rating and cup lock; repeatable seeded stock cup field, fixed stock opponents, permissible cosmetic edits and rejection of mechanical edits, final prize and duplicate-result protection. Settlement cases use synthetic test race records, not measured race results. Existing actual simulation/AI/competition tests remain available. No profile, save, part, price, class rule or reward table was modified.

## Verification status

Targeted source and GitHub changed-file inspection completed. Local git ls-remote again failed with Could not resolve host: github.com. New and existing Vitest, lint, typecheck, build, browser tests and actual race timing verification are not executed. Keep same Draft PR #18, [skip ci], branch preview disabled through FR07; no manual Actions, merge or deployment. FR07 will validate legacy saved vehicles and outstanding competition/reward state.

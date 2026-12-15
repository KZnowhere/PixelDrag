# FR07 — Legacy Save Migration

## Compatibility decision

Reviewed the pre-removal planner at e9fd90557494d9198b56eeb20e0f848ef8639e83 and the current FR06 branch. The old planner writes configuration, installed IDs, tune and style directly into OwnedVehicle, plus inventory rows and a service receipt. There is no required preset ID in the serialized OwnedVehicle schema. Removing the planner and its UI does not require a destructive rewrite. Existing v2 save documents, progression v1 and profile repository v1 remain supported. Existing parseSave adapters cover v0 (pre-release fixture) and v1; migrateVehicleSave projects ownership without rewriting balances, timestamps or vehicle IDs. Keep the existing policy version 2.

A previously purchased Street Diesel, Drag Street or Pro Diesel Drag remains an ordinary player-owned D300 with its actual installed parts. Do not match or reset its appearance based on a removed recipe. Player-created tuning presets and saved conversion configurations remain distinct from deleted predefined builds. Historical paid service ledger entries remain valid; exact retries are read-only and never call the retired planner. New service inventory grants remain rejected by FR03. Existing legacy V1 cup lock migration validates the original complete lock and preserves event identity/round/field. Pending reward claims remain atomic and cannot be restored after settlement.

## Added regression coverage

factoryOnlyMigration.test.ts reconstructs the legacy serialized shape using historical test data and the old planner's materialization behavior, not the new individual-fit fixture generator. Includes four historic configurations across v0/v1/v2 save adapters, current/backup migration idempotence, historical service retry, independent profile switching and explicit backup restore, paid final/pending reward claim and replay protection, corrupt-data rejection. Uses synthetic local storage and profile fixtures, not real player data or captures of actual historical user saves.

## Verification

No production parser, persistence schema, migration policy version, economy, save files or actual user profiles changed. Local git ls-remote on this turn failed DNS (Could not resolve host: github.com); no runtime tests executed. New cases are authored and still require Vitest/typecheck/build and browser verification in FR08. Same Draft PR #18, [skip ci], Vercel Preview remains disabled, no manual Actions or deployment. 

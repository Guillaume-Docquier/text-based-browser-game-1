# Game rule tests

Run `pnpm --filter shared test --project game-rules`. Exercise pure calculations and schemas directly with explicit domain values. Supply alternate definitions when a rule must follow a configurable capability, recipe or income.

Use the turn-planning tests to check a player's choices, reservations and draft effects. The planning tests can also compare a preview with settlement from the same facts. Use the turn-resolution tests for awards, turn advancement and the first turn that new buildings produce income. Run `pnpm test --project linting linting/tests/shared-boundaries.test.ts` to check the module import rules.

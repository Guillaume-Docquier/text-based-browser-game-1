# Testing

Choose tests according to the behavior they cover.

1. e2e for critical user flows
2. integration tests through real seams
3. focused/property tests for pure domain modules
4. unit tests when they test meaningful behavior, not implementation details

Use production code. Never use `vi.mock` or `jest.mock` for module mocking. Exercise dependencies through

- constructor-injected interfaces/classes
- local database substitutes such as PGLite
- in-memory adapters when behavior is simple
- fake external adapters when needed

Assert observable results such as

- returned value/error
- persisted state
- emitted event/message
- rendered response
- sent email record in a fake/local adapter

Avoid spy-driven tests like `expect(sendEmail).toHaveBeenCalledWith(...)` unless the interaction itself is the only observable behavior.

For persistence behavior, prefer PGLite/local DB-backed tests over hand-rolled in-memory fakes when SQL/schema/transaction behavior matters.

## Test data and assertions

- Use stub factories for test data. Use a mock implementation only when a test must control or observe a dependency that it cannot exercise reliably. Keep stubs and mocks beside the type in `.stub.ts` and `.mock.ts` files. See [ADR-017](docs/architecture/decisions/017-stubs-and-mocks.md).
- When verifying a `Result` in Vitest, compare the whole value, for example `expect(result).toEqual(Result.Success(expectedValue))`. For setup expected to succeed, use the `extractSuccess` test helper. See [ADR-018](docs/architecture/decisions/018-result-handling-in-tests.md).
- Declare Vitest tests with `it` or `test` imported from `vitest`. Do not use Vitest custom fixtures. See [ADR-035](docs/architecture/decisions/035-do-not-use-vitest-custom-fixtures.md).

### Verify only the behavior described by the requirement

Each assertion should help establish the required behavior. Avoid checking independent behaviors just because they appear in the same result. For example, a test for planet ownership transfer should check that the winner owns the planet. Leave ship consumption to its own test.

For each assertion, ask whether it could fail while the requirement remains satisfied. If so, reconsider whether it belongs in the test.

### Compare results directly

Compare the returned value with an explicit expected value in the test body. Use `toStrictEqual` for a complete result and `toMatchObject` when only some fields matter.

- Compare the entire array, even when you expect one item. Both matchers check array length, order and the contents of each item.
- Keep deterministic output in the order returned. Sort only when the order can vary between runs with the same inputs.
- Avoid destructuring, searching, filtering or mapping the actual result when a direct comparison expresses the expectation. Transform the result when the requirement concerns a derived property, such as uniqueness.
- Give test data descriptive names so the failure output identifies the affected item. Prefer a little repetition over a helper that hides the expected behavior.

For example, this test passes even if the function returns extra reports.

```ts
const [report] = computeFogOfWarUpdates(gameState, movements)

expect(report?.starObservations).toHaveLength(1)
expect(report?.starObservations[0]?.starId).toBe(star.id)
```

Check the complete list of reports in one assertion.

```ts
const reports = computeFogOfWarUpdates(gameState, movements)

expect(reports).toMatchObject([
  {
    playerId: player.id,
    starObservations: [{ starId: star.id }],
    planetObservations: [],
    visibleShipIds: [ship.id],
  },
])
```

## Package test files

Keep package tests beside the code they exercise. Put reusable test-only helpers and suite setup in the package's `src/testing/` directory, and keep tests for a helper beside it. Name helpers for what they provide, such as `mapGeometry.ts` or `createIntegrationTestDb.ts`. A helper used by one test file can stay in that file.

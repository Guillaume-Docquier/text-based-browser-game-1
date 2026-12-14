# Turn Resolution tests

## Behavioral requirements testing

Behavioral requirements are tested in `resolveTurn.test.ts`. Follow the [behavioral requirement test convention](../../../../docs/architecture/decisions/038-link-behavioral-requirements-to-test-declarations.md).

Use fast-check for property-based tests. Use fast-check only when it provides real benefits over it.each or pre-built examples. fast-check is slow and makes tests harder to read, so it must be worth it when we use it.

Use StrykerJS to check which changes the tests detect. Run `pnpm --filter shared mutation:turn-resolution` from the workspace root. Mutation tests run locally and have no score threshold. Use them to evaluate if important code is not exercised but should be.

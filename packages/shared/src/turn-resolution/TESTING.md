# Turn Resolution tests

## Behavioral requirements testing

Create `resolveTurn.test.ts` when you add the first behavioral requirement. Use fast-check for property-based tests and StrykerJS to check which changes the tests detect.

Follow the [behavioral requirement test convention](../../../../docs/architecture/decisions/038-link-behavioral-requirements-to-test-declarations.md).

Once the requirement suite exists, run `pnpm --filter shared mutation:turn-resolution` from the workspace root. Mutation tests run locally and have no score threshold.

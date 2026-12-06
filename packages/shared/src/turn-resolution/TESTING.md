# Turn Resolution tests

## Behavioral requirements testing

Create `resolveTurn.test.ts` when you add the first behavioral requirement. Use fast-check for property-based tests and StrykerJS to check which changes the tests detect.

Follow the [behavioral requirement test convention](../../../../docs/architecture/decisions/038-link-behavioral-requirements-to-test-declarations.md).

The mutation testing part is still under iteration. It doesn't yet run in the CI because it is slow. Running it locally is informational and helps identify gaps in testing.

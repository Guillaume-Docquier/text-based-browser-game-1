# Turn Resolution tests

## Behavioral requirements testing

Behavioral requirements are tested in `resolveTurn.test.ts`. Property based testing using fast-check and mutation testing using stryker-js are leveraged to provide adequate coverage and verify it.

Follow the [behavioral requirement test convention](../../../../docs/architecture/decisions/038-link-behavioral-requirements-to-test-declarations.md).

The mutation testing part is still under iteration. It doesn't yet run in the CI because it is slow. Running it locally is informational and helps identify gaps in testing.

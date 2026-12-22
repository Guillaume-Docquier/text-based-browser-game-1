# Fog of War tests

## Behavioral requirements testing

Behavioral requirements are tested in [computeFogOfWarUpdates.test.ts](computeFogOfWarUpdates.test.ts). Follow the [behavioral requirement test convention](../../../../docs/architecture/decisions/038-link-behavioral-requirements-to-test-declarations.md).

Use StrykerJS to check which changes the tests detect. Run `pnpm --filter shared mutation:fog-of-war` from the workspace root. Mutation tests run locally and have no score threshold. Review surviving mutations to identify gaps in the tests for the [behavioral requirements](computeFogOfWarUpdates.requirements.md).

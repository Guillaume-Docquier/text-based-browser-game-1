# Galaxy Creation tests

## Generator snapshots

Because galaxy generation is procedural and large scale, it is hard to assert in code that the overall generated galaxy makes sense. It is easier to inspect visually sometimes.

When an intentional generator change alters a snapshot, run `pnpm map-gen:previews` to regenerate the [tracked previews](previews/). The cluster and spiral galaxies for seed 1234 include star system samples. The eight additional spiral galaxies use `--no-systems` to produce only overviews. Inspect the SVG before updating the expected Vitest snapshots.

## Behavioral requirements testing

Behavioral requirements are tested in `createGalaxy.test.ts`. Property based testing using fast-check and mutation testing using stryker-js are leveraged to provide adequate coverage and verify it.

Follow the [behavioral requirement test convention](../../../../docs/architecture/decisions/038-link-behavioral-requirements-to-test-declarations.md).

The mutation testing part is still under iteration. There are no thresholds configured and the CI step is informational until we have a good enough workflow and coverage.

Run mutation tests with `pnpm --filter shared mutation:galaxy-creation`

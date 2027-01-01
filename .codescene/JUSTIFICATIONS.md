# CodeScene threshold justifications

`code-health-rules.json` overrides the CodeScene defaults in `template.json` for the following reasons.

## `packages/shared/src/{fog-of-war/computeFogOfWarUpdates,galaxy-creation/createGalaxy,turn-resolution/resolveTurn}.test.ts`

[ADR-038](../docs/architecture/decisions/038-link-behavioral-requirements-to-test-declarations.md) keeps one test declaration per behavioral requirement in the entry point's test file. These suites grow with the specification. We raise `file_lines_of_code_for_warning` from 1,000 to 3,000.

Tests for different requirements often repeat the same setup so each test can be read in isolation. We raise `function_duplication_min_lines_of_code_for_check` from 20 to 40 for these suites and keep the similarity threshold at 85%.

**CONSTRAINT:** [CodeScene](https://codescene.io/docs/guides/technical/code-health.html) does not support overriding the 75-function threshold for `Number of Functions in a Single Module`. We disable this rule only for these suites.

## `**/*.test.ts`

| Threshold                                          | Default | Configured | Justification                                                                                                            |
| -------------------------------------------------- | ------: | ---------: | ------------------------------------------------------------------------------------------------------------------------ |
| `function_complex_conditional_branches_warning`    |       2 |          3 | 2 is a bit too intense.                                                                                                  |
| `function_duplication_min_lines_of_code_for_check` |      10 |         20 | Ignore short, commonly repeated test setup snippets.                                                                     |
| `function_duplication_min_similarity_percentage`   |      75 |         85 | Many tests a small modifications of other tests.                                                                         |
| `function_lines_of_code_warning`                   |      70 |        100 | Unit tests need room for explicit Arrange, Act, and Assert sections. We favor self contained tests, so they can get big. |

## `**/*.spec.ts`

| Threshold                                          | Default | Configured | Justification                                                               |
| -------------------------------------------------- | ------: | ---------: | --------------------------------------------------------------------------- |
| `function_complex_conditional_branches_warning`    |       2 |          3 | 2 is a bit too intense.                                                     |
| `function_duplication_min_lines_of_code_for_check` |      10 |         20 | Ignore short, commonly repeated scenario setup snippets.                    |
| `function_duplication_min_similarity_percentage`   |      75 |         85 | Only flag test duplication when the duplicated code is substantially alike. |
| `function_lines_of_code_warning`                   |      70 |        200 | Browser tests are usually larger than normal code.                          |

## `**/*.router.ts`

| Threshold                                       | Default | Configured | Justification                                                                                                                                    |
| ----------------------------------------------- | ------: | ---------: | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `function_complex_conditional_branches_warning` |       2 |          3 | 2 is a bit too intense.                                                                                                                          |
| `function_cyclomatic_complexity_warning`        |       9 |         15 | A `create*Router` function contains multiple route definitions, so CodeScene scores the whole router factory instead of each route individually. |
| `function_lines_of_code_warning`                |      70 |        200 | A `create*Router` function contains multiple route definitions, so CodeScene scores the whole router factory instead of each route individually. |

## `packages/shared/src/game-rules/orders/submission-finalizers/finalize*OrderSubmission.ts`

We raise `function_cyclomatic_complexity_warning` from 9 to 15 so each submission finalizer can keep its validation checks and their specific errors together. The checks can be numerous, but are kept simple.

## `**/*`

| Threshold                                       | Default | Configured | Justification           |
| ----------------------------------------------- | ------: | ---------: | ----------------------- |
| `function_complex_conditional_branches_warning` |       2 |          3 | 2 is a bit too intense. |

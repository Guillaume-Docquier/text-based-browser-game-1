# Link behavioral requirements to test results

## Status

Accepted

## Context

Galaxy Creation has explicit behavioral requirements. Reviewers need to see which tests exercise each requirement and whether those cases ran and passed. Each package runs its own tests.

## Decision

Record each observable behavior in the `## Requirements` table of `<entryPoint>.requirements.md` beside its public entry point. Give each requirement a stable ID that is unique across the repository. An empty table is valid.

Exercise the entry point in the associated `<entryPoint>.test.ts`. Write one test declaration per requirement and link each declaration to one requirement. When several inputs exercise the same behavior, use one `it.each` declaration. If separate declarations seem necessary, review whether the requirement describes distinct behaviors.

Use the exact ID, a space, and the exact requirement description as the test title. A parameterized title may append a space and a case label in square brackets. The title makes the link visible in ordinary test output. A change to the description requires a corresponding test edit so reviewers can check whether the assertions cover the revised wording.

Check ID uniqueness across all specifications. Within each package that has requirements, compare its specifications with the results of its full test run. Each requirement needs at least one result from its associated test file, and every linked row must pass. Unknown IDs, outdated titles, and skipped rows fail validation.

## Consequences

Each package can report its coverage independently. Reviewers can identify missing coverage and inspect individual failing examples. They still need to review the assertions and the one-declaration convention. Multiple results for one ID are expected when a declaration has several input rows.

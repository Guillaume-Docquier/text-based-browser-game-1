# Link behavioral requirements to test declarations

## Status

Accepted

### Amendment history

- 2026-11-30. Validate the association from test declarations so contributors can find missing tests before running a suite. The test runner reports execution outcomes.

## Context

We introduced behavioral requirements, a way to trace requirements over time and bind tests to the requirements they are protecting. Contributors need to see which requirements still need a test. Each package runs its own tests.

## Decision

Record each observable behavior in the `## Requirements` table of `<entryPoint>.requirements.md` beside its public entry point. Give each requirement a stable ID that is unique across the repository. An empty table is valid.

Exercise the entry point in the associated `<entryPoint>.test.ts`. Write one test declaration per requirement and link each declaration to one requirement. When several inputs exercise the same behavior, use one `it.each` declaration. If separate declarations seem necessary, review whether the requirement describes distinct behaviors.

Use the exact ID, a space, and the exact requirement description as the test title. A parameterized title may append a space and a case label in square brackets. The title makes the link visible in ordinary test output. A change to the description requires a corresponding test edit so reviewers can check whether the assertions cover the revised wording.

Check ID uniqueness across all specifications. For each requirement, look for the matching literal title on an `it` or `it.each` declaration in its associated test file. Report each requirement that lacks a match. An empty specification needs no test file.

## Consequences

Contributors can check all associations without starting any package’s test runner. The test suite reports failing cases. Reviewers assess the assertions and the one-declaration convention.

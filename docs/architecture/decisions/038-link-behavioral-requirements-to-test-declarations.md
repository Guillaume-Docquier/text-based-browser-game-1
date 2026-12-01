# Link behavioral requirements to test declarations

## Status

Accepted

### Amendment history

- 2026-11-30. Added a ticket table for exact changes so a reviewer can check each linked ticket against the PR diff.
- 2026-12-01. Ticket authors choose the prefix for an addition so the PR can assign the next number when it implements the requirement.

## Context

We introduced behavioral requirements, a way to trace requirements over time and bind tests to the requirements they are protecting. Contributors need to see which requirements still need a test. Each package runs its own tests.

## Decision

Record each observable behavior in the `## Requirements` table of `<entryPoint>.requirements.md` beside its public entry point. Give each requirement a stable ID that is unique across the repository. An empty table is valid.

Exercise the entry point in the associated `<entryPoint>.test.ts`. Write one test declaration per requirement and link each declaration to one requirement. When several inputs exercise the same behavior, use one `it.each` declaration. If separate declarations seem necessary, review whether the requirement describes distinct behaviors.

Use the exact ID, a space, and the exact requirement description as the test title. A parameterized title may append a space and a case label in square brackets. The title makes the link visible in ordinary test output. A change to the description requires a corresponding test edit so reviewers can check whether the assertions cover the revised wording.

Check ID uniqueness across all specifications. For each requirement, look for the matching literal title on an `it` or `it.each` declaration in its associated test file. Report each requirement that lacks a match. An empty specification needs no test file.

### Request changes in a GitHub ticket

Use a second-level `## Behavioral requirements` heading followed by one Markdown table. Each row requests one change. Preserve the exact requirement text, including punctuation. For an addition, enter the module prefix and any facet in the ID column. For example, use `GC` for a module-wide Galaxy Creation rule or `GC-STAR` for a star rule. The PR appends the next four-digit number, such as `GC-STAR-0005`. The scope check requires that exact prefix and requirement text. For a modification, give the existing ID and the final text. For a removal, copy the ID and text from the base specification.

```markdown
## Behavioral requirements

| Change | ID      | Requirement                                             |
| ------ | ------- | ------------------------------------------------------- |
| Add    | GC-STAR | Each star has a name.                                   |
| Modify | GC-0001 | When the player list is empty, every planet is unowned. |
| Remove | GC-0002 | Each player starts with two planets.                    |
```

Omit the section or use an empty table when the ticket requests zero changes. For example, a fix can restore behavior already in the specification.

```markdown
## Behavioral requirements

| Change | ID  | Requirement |
| ------ | --- | ----------- |
```

The PR must deliver every row from every ticket linked with `fixes` or `part of`. The scope check compares the requirements tables at the merge base and PR head. An unreadable table or a missing change fails the check. For work that spans PRs, split the requests into implementation sub-issues and link each PR to its own sub-issue. Linking the parent brings its entire table into scope.

## Consequences

Contributors can check all associations without starting any package’s test runner. The test suite reports failing cases. Reviewers assess the assertions and the one-declaration convention.

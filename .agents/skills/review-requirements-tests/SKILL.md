---
name: review-requirements-tests
description: Review Behavioral Requirements tests to make sure they properly test the requirements. Use when asked to review if Behavioral Requirements are properly tested.
---

# Review Requirements Tests

## Scope

Unless you are told a specific scope of requirements to review, review the full diff of the current branch compared to its base. Look for new/changed requirements tests, as per [behavioral requirement test convention](../../../docs/architecture/decisions/038-link-behavioral-requirements-to-test-declarations.md).

Your goal is to evaluate whether the tests accurately test the requirements they are covering. You are not assessing whether the requirement is correct or wanted.

## Evaluation Criteria

For every test reviewed, your final report should include an answer to each of these questions:

- Does the test look correct at first glance?
- Is the test actually correct?
- Does the test handle the right inputs?
- Does the test produce a clear failure?

### Does The Test Look Correct At First Glance?

Your first step is to read the test without checking the underlying implementation. Just by reading the Arrange/Act/Assert sections, does the test sound like it is testing the requirement correctly. If you read the test name and the implementation doesn't match your expectations, report what you expected to see or not to see in that test and why you expected to see or not to see it.

### Is The Test Actually Correct?

After that first high level pass, now dig into the test's implementation to actually validate that it does test the associated requirement. If the test is not correct, explain why. If the test `Did Not Look Correct At First Glance`, use the test code exploration findings to provide more suggestions as to how to make it look correct.

### Does The Test Handle The Right Inputs?

Most requirements will need `it.each` or property-based testing via `fast-check` to run the same test on different inputs. Does the test under review need `it.each`/property-based testing, does each case test a significant variation, and are there missing cases that should be considered?

### Does The Test Produce A Clear Failure?

When a test fails, do we understand what should be fixed based on the test output, without having to reverse engineer the test itself? A test that fails with `expected false to be true` is an example of generally unclear test failure, because it doesn't tell you what was verified. `expected { id: 1, owner: null } to be { id: 1, owner: String }` gives a lot more information. We expected an owner and did not get one for id 1.

### Final Report Example

```
All four createGalaxy requirements have a matching test, and all four assertions correctly check the stated behavior. One input gap remains at the public entry point. GC-PLNT-0003 never exercises a galaxy with exactly enough planets for the supplied players. All 11 tests in the requirement, topology, and home-planet suites passed.

| Requirement | Correct at first glance? | Actually correct? | Right inputs? | Clear failure? |
|---|---|---|---|---|
| GC-0001 · Empty player list | Yes. The test passes `[]` and checks every planet. | Yes. It checks `ownerPlayerId === null`, the domain’s unowned value. A missing owner field also fails. | Yes. All eight seeds produce populated galaxies, so the assertion exercises real planets. | **No.** If a planet has an owner, the assertion reports only `expected false to be true`. It omits the planet ID and the unexpected owner ID. |
| GC-SYS-0002 · Distinct grid cells | Yes. The test converts each star position to a cell and checks uniqueness. | Yes. Flooring both axes identifies the one-light-year cell. Two returned systems in the same cell fail the assertion. | Yes. Each sampled spiral produced 334–390 duplicate cell placements before filtering. A topology test also exercises two points in one cell beside a point in the next cell. | **Partial.** A failure could show 599 distinct cells for 600 systems. The counts reveal a collision, but omit the cell and the systems that share it. |
| GC-PLNT-0003 · One planet per player | Yes. The test compares all assigned owners with the supplied players. | Yes. It removes only `null` and compares sorted arrays with duplicates preserved. A missing player, a second planet for one player, or an unknown owner all fail. | **Partial.** The eight runs supplied 1–8 players for 2,842–3,281 planets. A home-planet test covers three players for three planets. The entry-point test would still pass if `createGalaxy` incorrectly required a spare planet. | **Yes.** If one player owns two planets and another owns none, the sorted owner-ID diff shows the repeated ID and the missing ID. |
| GC-SYS-0004 · Coordinate bounds | Yes. The test checks the minimum and maximum across both axes. | Yes. The assertion allows zero and rejects the diameter itself. | Yes for the current API. The settings type fixes the diameter at `100`. Seven of eight seeds produced out-of-bounds candidates. A topology test supplies exact boundary values on both axes. | **Partial.** A maximum of 101 against the limit of 100 explains the violation. The combined maximum leaves the star and axis unidentified. |
```

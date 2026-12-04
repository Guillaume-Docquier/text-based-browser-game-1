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

- Is the test understandable in isolation?
- Is the test actually correct?
- Does the test handle the right inputs?
- Does the test produce a clear failure?

### Is The Test Understandable In Isolation?

Your first step is to read the test body before inspecting any helper or production code. Identify:

- Which inputs exercise the requirement?
- Which public operation is being tested?
- Which outputs are examined?
- What values or relationships are expected?

If answering any question requires opening a test helper, report a readability finding. Explain which information the helper conceals.

### Is The Test Actually Correct?

After that first high level pass, now dig into the test's implementation to actually validate that it does test the associated requirement. If the test is not correct, explain why. If the test `Was Not Understandable In Isolation`, use the test code exploration findings to provide more suggestions as to how to make it look correct.

### Does The Test Handle The Right Inputs?

Most requirements will need `it.each` or property-based testing via `fast-check` to run the same test on different inputs. Does the test under review need `it.each`/property-based testing, does each case test a significant variation, and are there missing cases that should be considered?

### Does The Test Produce A Clear Failure?

When a test fails, do we understand what should be fixed based on the test output, without having to reverse engineer the test itself? A test that fails with `expected false to be true` is an example of generally unclear test failure, because it doesn't tell you what was verified. `expected { id: 1, owner: null } to be { id: 1, owner: String }` gives a lot more information. We expected an owner and did not get one for id 1.

`expect.objectContaining()` and the 2nd `expect()` argument are good tools for this.

### Final Report Example

```
All four requirement tests passed, along with six related topology tests. All four assertions match their requirements. I found one readability issue and one way to make failures easier to diagnose.

| Requirement | Understandable in isolation? | Correct? | Right inputs? | Clear failure? |
|---|---|---|---|---|
| GC-0001 | Yes. Passes an empty player list and checks every planet. | Yes. Requires `ownerPlayerId` to be explicitly `null`. | Yes. The four galaxies contained 3,495–3,706 planets each. | Yes. The assertion includes the planet and its unexpected owner. |
| GC-SYS-0002 | Yes. Groups stars by grid cell. | Yes. Floors both coordinates and rejects any cell with multiple stars. | Yes. Each seed produced 55–71 duplicate placements before filtering. | Yes. Reports the shared cell and the star IDs. |
| GC-PLNT-0003 | Yes. Compares assigned owners with the supplied players. | Yes. Sorting preserves duplicates, so missing, repeated, and unknown owners all fail. | Yes. Two seeds each exercise every player count from 1 through 16. | **Partial.** The ID diff shows the ownership error, but the failure does not name the player count. |
| GC-SYS-0004 | **Partial.** You must read `inSquare` to verify which endpoints it includes. | Yes. Both axes allow zero and exclude the diameter. | Yes. Every seed produced candidates beyond all four edges. A topology test also exercises the exact boundaries. | Yes. The assertion includes the star, its coordinates, and the expected interval. |

I recommend adding count to the ownership assertion’s message (line 81) and making 0 <= position < diameter visible in the bounds test.

I assessed failure clarity from the assertions. No files changed.
```

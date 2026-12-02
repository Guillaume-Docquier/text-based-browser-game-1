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

### Does The Test Look Correct At First Glance?

Your first step is to read the test without checking the underlying implementation. Just by reading the Arrange/Act/Assert sections, does the test sound like it is testing the requirement correctly. If you read the test name and the implementation doesn't match your expectations, report what you expected to see or not to see in that test and why you expected to see or not to see it.

### Is The Test Actually Correct?

After that first high level pass, now dig into the test's implementation to actually validate that it does test the associated requirement. If the test is not correct, explain why. If the test `Did Not Look Correct At First Glance`, use the test code exploration findings to provide more suggestions as to how to make it look correct.

### Does The Test Handle The Right Inputs?

Most requirements will need `it.each` or property-based testing via `fast-check` to run the same test on different inputs. Does the test under review need `it.each`/property-based testing, does each case test a significant variation, and are there missing cases that should be considered?

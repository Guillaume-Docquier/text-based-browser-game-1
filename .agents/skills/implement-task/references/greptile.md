# Greptile review

## Request once, after CI is green

After confirming CI is green for the current PR head, inspect the PR conversation for an existing `@greptileai` review request for this task. If none exists, post one PR comment with the required agent disclaimer on the first line and the trigger on its own line below it.

```text
@greptileai
```

Record its comment ID or URL and the reviewed head SHA. If posting has an uncertain outcome, read the PR comments to determine whether it succeeded before retrying. Never post a second trigger on resume, after fixes, or because the review is slow.

## Assess and respond

Monitor the PR's reviews, review threads, and conversation until Greptile finishes the requested review. An acknowledgement or pending review is not completion. Read the completed review and all of its comments, including paginated results and any findings outside inline threads.

Greptile is advisory, not authoritative. Evaluate each finding against the code, agreed request, repository guidance, and available evidence. Use your judgment; accept correct, relevant feedback and decline incorrect, unnecessary, or out-of-scope suggestions. Apply the same scope rule to flaky tests raised by Greptile.

For every actionable Greptile finding:

- **Addressed:** Implement and verify the fix, commit and push it, then reply in the review thread explaining the change and rationale, with the commit or supporting evidence when useful.
- **Declined:** Reply in the review thread explaining why the suggested change is not appropriate, with concrete reasoning or evidence.

After replying, resolve the review thread for either decision. Do not resolve without a rationale or claim a fix before it exists. For findings in a top-level comment that GitHub cannot resolve, post a reply referencing that comment and explain the disposition; only claim resolution for threads actually resolved.

After any code changes, repeat the CI monitoring and repair loop until the latest PR head is green. Do not request Greptile again. Handle follow-up comments in the same review using the same judgment and reply/resolve process.

Keep monitoring while the requested review is pending. If Greptile reports a failure or access is unavailable, report the specific blocker with the PR link; do not claim this workflow is complete or post another trigger.

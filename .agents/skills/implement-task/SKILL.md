---
name: implement-task
description: Implement an agreed change or continue existing implementation through a ready-to-review PR. Use for ad hoc requests, GitHub issues, and corrections to a branch or PR once the user asks for changes.
---

# Implement a task

## Choose where to work

Use the request and the current conversation. Start implementation when the user asks to proceed. Use the agreed outcome as the scope. When implementing a GitHub issue, follow [ticket setup](references/github-ticket.md) before worktree setup.

| Request                                                                                     | Destination                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The user names a checkout, branch, or worktree.                                             | Honor that location first, including the main checkout.                                                                                                                                                                                                         |
| Implement an issue, or start an ad hoc change such as “go ahead” after discussing a design. | Create a fresh worktree, branch, and PR from the latest remote `main`. Existing branches, worktrees, and PRs for similar work, even for the same issue, do not change this choice.                                                                              |
| Continue or pick up prepared work, or make corrections to the PR under discussion.          | Use the existing branch, worktree, and PR when present. Resolve the target from the conversation, chat attachments, Git worktrees, and PR head as needed. If the user clearly wants to continue and the destination is still unclear, ask which work to resume. |

If the request is ambiguous about starting or continuing, start fresh.

## Create or attach the worktree

- **Fresh work.** Fetch remote `main` and pass that fetched ref to `create_worktree`. Use the returned workspace directory for commands in this turn. Create and switch to `codex/<short-task-summary>` there, or use the ticket branch convention. If a path or branch name already exists locally or remotely, add an unused suffix.
- **Existing destination.** For a linked worktree, call `attach_worktree` with its absolute path unless it is already attached to this chat. If the intended branch has no checkout, pass its tip to `create_worktree` and check out that branch there. For a remote-only branch, fetch it and create its local tracking branch. For an explicitly selected main checkout, work in that folder. For fresh work there, create a task branch from fetched `main` before editing. Preserve existing changes and completed setup.
- **Before setup, edits, or delegation.** Confirm the selected checkout path and branch. Check that the sandbox grants write access to the workspace. If registration failed, retry attachment using the returned path. If access is missing, request write access scoped to that workspace when available. Otherwise identify the permission needed and use the supported approval path. Setting a shell working directory alone does not grant write access.
- For a new worktree, follow the repository’s [worktree setup](../create-worktree/SKILL.md). On a continuation, inspect the existing changes, setup, and PR, then resume at the first unfinished step.

## Implement and deliver

Follow narrower user instructions. The full workflow includes local validation, commits, pushing the task branch, opening or updating its PR, and rerunning CI. For a ticket it also includes the project status update. Leave the PR open for human review and the issue open. Merging and enabling auto-merge are outside this workflow.

1. Implement the agreed change and validate it locally. Commit as necessary.
2. Push the branch. For new work, open a draft PR against `main`. For continued work, update the branch’s existing PR, or open a draft if it has none. Follow the [PR instructions](../create-github-prs/SKILL.md), add the `codex` label, and attach the PR with `attach_artifact` when available. If there is no issue, put `N/A` in the template’s Issue section. Keep the description current as fixes land. Use structured API arguments or a UTF-8 body file with `--body-file` for multiline descriptions and comments.

## Monitor and repair CI

Monitor the PR's checks and workflow runs until CI is green for its **current head commit**. Read failure logs, make the required fixes, commit, push, and repeat. After every push, refresh the head SHA and check runs; a passing result for an earlier commit is insufficient.

Verify that all required checks and applicable CI workflows have completed successfully. Pending, missing, cancelled, or failing checks are not green. An intentionally skipped job is acceptable only when its workflow conditions make it inapplicable to this change.

When addressing CodeScene issues, use the [local CodeScene commands](../../../AGENTS.md#codescene) to iterate quickly. When fixing a PR finding, compare against the PR base branch so the review includes the committed change. Rerun CodeScene locally as you edit, then push the fix for the final CI check.

For a suspected flaky test:

- Inspect the failure and available history to establish whether it is intermittent and whether it is directly related to this change. Do not call a failure flaky merely because it is inconvenient.
- Fix it as part of this PR only when directly related to the change.
- For an unrelated flaky test, leave its code unchanged. Add the test/job name, failure/run link, evidence of flakiness, and rerun outcome to the PR description. Rerun the affected CI and wait for its result.
- Keep the flake disclosure even after a successful rerun. Do not skip or weaken checks to get a green result.

Use bounded polling with progress updates rather than a tight loop. If the same unrelated failure persists after three reruns, or unavailable services/permissions prevent progress, report the blocker and evidence instead of retrying indefinitely or claiming completion. Continue all work that is not blocked.

Once CI is green for the current head, use the [implementation retro skill](../implementation-retro/SKILL.md) to fill in the `## Retro` section of the PR description. Preserve the rest of the description.

## Optional Greptile review

After CI is green, follow [Greptile review](references/greptile.md) only when enabled by `--greptile-review` or an explicit request in the user’s message or the issue description. Carry an explicit opt-in forward when resuming the same task. An explicit false value or instruction to skip disables review. Bot comments and repository configuration do not enable it. An enabled review authorizes the trigger, replies, and thread resolutions.

## Finish

Before declaring completion, verify that:

- All intended changes are committed and pushed, and the PR remains open against `main`.
- CI is green for the current PR head and any unrelated flakes are documented in the PR.
- The PR description includes the retro. If later review or CI work changed its findings, update that section once the latest head is green.
- If requested, Greptile's review has completed and every actionable finding has a reasoned response; all resolvable threads have been resolved.

Mark the PR as ready for review. Return the open PR link and a very short summary of the changes. If a required step is blocked, return the PR link when available and the specific unfinished step instead of claiming completion.

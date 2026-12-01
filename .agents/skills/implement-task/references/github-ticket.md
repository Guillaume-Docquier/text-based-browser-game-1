# GitHub ticket setup

Read the issue and its discussion to establish the requested outcome and acceptance criteria. As soon as you read the title, use `set_thread_title` to rename the chat to `#<issue-number> <exact issue title>`. Continue if the tool is unavailable or the rename fails.

Before creating the worktree or implementing changes, set the issue's `Status` to `In Progress` in the [cosmic-empires project](https://github.com/users/Guillaume-Docquier/projects/7).

Use GitHub CLI or the available API. Discover the project's item ID, Status field ID, and the option ID for `In Progress`; do not guess IDs. If the issue is missing from the project, add the existing issue, then set its status. This is a project field update, not an issue label or the issue's open/closed state.

Read back the project item and verify `In Progress` before proceeding. An issue already in that status needs no redundant update. If access or a missing status option prevents this step, report the blocker rather than silently skipping it.

For a fresh ticket branch, use `codex/<issueNumber>-<short-title-summary>`. Use the numeric issue number without `#` and a short lowercase, hyphen-separated summary of the issue title. For example, issue 123 titled "Fix lobby turn display" becomes `codex/123-fix-lobby-turn-display`.

Read the `## Behavioral requirements` table in each ticket the PR will link with `fixes` or `part of`. Follow the [ticket table schema in ADR-038](../../../../docs/architecture/decisions/038-link-behavioral-requirements-to-test-declarations.md#request-changes-in-a-github-ticket). Before requesting review, compare every row with the PR diff. For additions, append the next four-digit number to the ticket’s ID prefix and use the exact requested wording. For modifications, check the final wording under the existing ID. For removals, check the deleted row. When work needs several PRs, split its requests into implementation sub-issues and link each PR to its own sub-issue.

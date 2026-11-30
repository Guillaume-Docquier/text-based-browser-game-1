# GitHub ticket setup

Read the issue and its discussion to establish the requested outcome and acceptance criteria. As soon as you read the title, use `set_thread_title` to rename the chat to `#<issue-number> <exact issue title>`. Continue if the tool is unavailable or the rename fails.

Before creating the worktree or implementing changes, set the issue's `Status` to `In Progress` in the [cosmic-empires project](https://github.com/users/Guillaume-Docquier/projects/7).

Use GitHub CLI or the available API. Discover the project's item ID, Status field ID, and the option ID for `In Progress`; do not guess IDs. If the issue is missing from the project, add the existing issue, then set its status. This is a project field update, not an issue label or the issue's open/closed state.

Read back the project item and verify `In Progress` before proceeding. An issue already in that status needs no redundant update. If access or a missing status option prevents this step, report the blocker rather than silently skipping it.

For a fresh ticket branch, use `codex/<issueNumber>-<short-title-summary>`. Use the numeric issue number without `#` and a short lowercase, hyphen-separated summary of the issue title. For example, issue 123 titled "Fix lobby turn display" becomes `codex/123-fix-lobby-turn-display`.

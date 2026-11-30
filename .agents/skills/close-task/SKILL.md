---
name: close-task
description: Close a Cosmic Empires task by disposing of its worktree resources, discarding local work in its linked worktree, deleting its local branch when applicable, and archiving the Codex chat. Use when the user asks to close or clean up a task.
---

# Close a task

A request to close the task authorizes discarding staged and unstaged changes, untracked and ignored files in the task's linked worktree, and unpushed commits on its local branch. Proceed without a separate preservation step or confirmation. Leave pull requests and remote branches alone.

## Identify the checkout

Use `git rev-parse --show-toplevel` and `git worktree list --porcelain` to capture the task checkout's absolute path, its local branch (if any), and the main checkout's absolute path. The first worktree entry is the main checkout.

If the task is in the main checkout, archive the chat directly. Only a linked task worktree qualifies for resource, worktree, and branch removal.

## Dispose of worktree resources

Confirm that the task worktree's `.env` selects its dedicated Compose project. Run `pnpm wtd` from the worktree root while its configuration still exists. If disposal fails, report the failure and leave the worktree and chat available for retry.

## Remove the worktree and local branch

Run subsequent shell commands with the main checkout as their working directory. For a Codex-managed worktree, call `archive_worktree` with the captured task path. If Codex refuses because the task worktree is the chat's primary checkout, continue with the Git command below. Use the same command directly for an unmanaged worktree.

```powershell
git worktree remove --force -- "<absolute task worktree path>"
```

Verify with `git worktree list --porcelain` that Git has removed the captured task path. If a lock prevents deletion of the directory, continue only after verifying that Git no longer lists it and that it is empty, including hidden entries. Report the locked directory's path.

If the task had a local branch, delete it from the main checkout with `git branch -D -- "<captured branch>"`. Skip this step for a detached HEAD. Never delete `main` or a branch in use by another worktree.

For any other removal failure, report what remains and keep the chat open for retry.

## Archive the chat

After cleanup, call `set_thread_archived` with `archived: true` and omit `threadId` to archive the current chat. Confirm the result and report the completed cleanup briefly.

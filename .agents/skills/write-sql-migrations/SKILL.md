---
name: write-sql-migrations
description: Use whenever an agent plans to write or edit a SQL migration in Cosmic Empires. Decide whether to generate with Drizzle, reset the worktree database, or add handwritten SQL.
---

# Write SQL migrations

Before writing SQL, ask yourself two questions. What would a fresh database be missing without this SQL? Can Drizzle generate it from the [TypeScript schema](../../../packages/backend/src/lib/db/schema.ts)?

- If the SQL only updates rows from an earlier schema, stop. Never write a backfill. For a breaking schema change, update the TypeScript schema and run `pnpm db:nuke` from the task’s isolated worktree. This regenerates the tracked Drizzle history, syncs handwritten SQL, and rebuilds and seeds the database. Verify the affected behavior with a new game.
- If Drizzle supports the object and the change is compatible, update the TypeScript schema and run `pnpm --filter backend db:generate --name <descriptive-migration-name>`.
- Write SQL by hand only for an object that every fresh database needs and Drizzle cannot generate. The [turn-state notification triggers](../../../packages/backend/migrations/0000_notify-turn-state.sql) qualify because they must watch future changes even when the tables start empty.

## Add handwritten SQL

1. Add `NNNN_descriptive-name.sql` under [packages/backend/migrations/](../../../packages/backend/migrations/). Use the next four-digit source number and a unique lowercase, hyphen-separated name. The number orders handwritten sources. The name identifies the entry in the Drizzle journal.
2. Write SQL that runs after the current schema and earlier handwritten files. Separate top-level statements with `--> statement-breakpoint`, as in the trigger example. To change a migration already in deployment history, append a new numbered file and preserve the original file’s name and SQL.
3. Run `pnpm --filter backend db:sync-custom` from the worktree root after generating any schema changes the SQL depends on. For a breaking change, `pnpm db:nuke` performs this sync during the rebuild. Commit the source file and the resulting changes under `packages/backend/drizzle/`, including the journal and snapshot.
4. Apply the migrations to the isolated worktree database with `pnpm --filter backend db:migrate` if the rebuild has not already applied them. Exercise the behavior the new object provides.

See the [backend migration policy](../../../packages/backend/ARCHITECTURE.md#migrations) and [ADR-036](../../../docs/architecture/decisions/036-keep-handwritten-postgresql-schema-sql-outside-generated-migrations.md).

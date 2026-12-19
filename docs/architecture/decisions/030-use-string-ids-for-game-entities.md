# Use String IDs for Game Entities

## Status

Accepted

### Amendment history

- 2026-10-01: Clarified that this decision applies to entities within a game. The identifier for the game itself (`GameId`) is outside this decision and may remain numeric.
- 2026-12-19 — Chose PostgreSQL `uuid` columns to reduce storage for entity IDs and their references. This requires UUID strings throughout the application.

## Context

Game logic, API contracts, and the frontend use strings to refer to entities within a game. A single representation avoids conversions between numbers and strings when IDs cross the API. The game only requires each ID to be unique within its scope, so the original decision left the string format open.

PostgreSQL stores a UUID in 16 bytes in a `uuid` column. The same UUID in standard text form takes 36 bytes before storage overhead. An ID can appear in many rows. For example, each building stores a reference to its planet. Using `uuid` columns saves space each time we store the ID or a reference to it.

## Decision

Use PostgreSQL `uuid` columns for the IDs of entities within a game and for all foreign keys that reference them. Keep the game's own ID (`GameId`) numeric.

For persisted entities, generate UUIDs, validate them with Zod, and use UUID strings in domain models, API contracts, and frontend code. This rule excludes IDs used only in memory, such as `ContestId` during turn resolution.

## Consequences

The application keeps a single string representation while PostgreSQL stores each UUID in a compact form. Generators and test fixtures must supply valid UUIDs even when a shorter label would uniquely identify an entity. Code that requires numeric ordering or arithmetic must use a separate value.

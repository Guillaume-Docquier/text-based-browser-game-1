# Use String IDs for Game Entities

## Status

Accepted

### Amendment history

- 2026-10-01: Clarified that this decision applies to entities within a game. The identifier for the game itself (`GameId`) is outside this decision and may remain numeric.
- 2026-12-19 — Required UUID strings and PostgreSQL `uuid` columns so validation and storage both reject arbitrary text.

## Context

IDs for entities within a game are used across persistence, game logic, API contracts, and the frontend. These IDs cross a serialization boundary before reaching the frontend. Allowing numeric IDs in some places and string IDs in others requires conversions and makes references to the same entity less consistent across the system.

Numeric IDs are a possible representation, but their compactness does not outweigh the cost of maintaining two representations as an ID moves through the application.

An unrestricted string accepts a name in place of an ID. UUIDs let the application and database check the format while the application continues to use strings.

## Decision

Represent every ID for an entity within a game as a UUID string in domain models, API contracts, and frontend code. Validate the UUID format in Zod schemas. Use PostgreSQL `uuid` for ID columns and their foreign keys. The identifier for the game itself (`GameId`) remains numeric.

## Consequences

Entity references have one consistent representation across layers, and serialization does not require converting numeric IDs to strings for frontend use. New entity types follow the same convention without choosing an ID representation separately.

Fixtures and generators must supply valid UUIDs. Code that requires numeric ordering or arithmetic must use a separate value.

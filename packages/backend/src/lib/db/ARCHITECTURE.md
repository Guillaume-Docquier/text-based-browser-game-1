# Database schema

Use camelCase for TypeScript column names. Pass the PostgreSQL snake_case name explicitly to Drizzle's column builder, including when both names are identical. See [ADR-021](../../../../../docs/architecture/decisions/021-snake-case-column-names.md).

Application code supplies business defaults when it creates rows. Retain primary keys, foreign keys, unique constraints and `NOT NULL`. The database supplies defaults for timestamps that capture the current time and for incrementing primary keys. UUID primary keys may also have defaults. Keep business validation such as numeric ranges in application code. See [ADR-029](../../../../../docs/architecture/decisions/029-application-supplied-business-defaults.md).

The `items` table stores each item at one warehouse planet, cargo ship or the Sun. `owner_player_id` is the current owner and is null for public items. Ownership transfers preserve the producer, source and haul records. A mine stores its output ownership policy in `buildings.mine_output`.

The `orders` table stores one accepted instruction per row. Its UUID, game, turn and player are relational columns. The JSONB payload holds the shared order type and its choices. The index on game, turn and player supports both a private plan and the worker's whole-turn read. The API computes prices and routes from settled facts. Mine output settings persist on the building across turns.

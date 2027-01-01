# Turn Resolution

[`resolveTurn`](resolveTurn.ts) computes a `GameStateDelta` and each player's fog of war update for the next turn from the game state at the start of the turn and the orders submitted for that turn. Replay requires the same input order and initial random generator state.

The backend [Turn Processing worker](../../../backend/src/turn-processing/ARCHITECTURE.md) owns scheduling and persistence.

## Input assumptions

The caller must supply a consistent game state and validate orders against the game rules. Turn Resolution skips these checks. Invalid input can produce an incorrect delta or cause resolution to fail.

## How effects work

Turn Resolution uses [Game Rules](../game-rules/ARCHITECTURE.md) to convert orders, ships and buildings into [effects](effects/).

Turn Resolution computes all effects from the same turn-start state before applying any of them. A Trade Center built this turn starts generating income next turn. A ship that departs this turn moves only through its order. Automatic movement applies to ships already in transit at turn start.

After contests, [effect prerequisites](effects/effectPrerequisites.ts) determine the order of application. Resource transfers precede departures and ship removal. Each turn, movement calculates ship speed from thrust and total mass after transfers. Cargo cannot change in transit, so the ship travels at the same speed until arrival.

Each effect handler updates a working copy of the world and records the same change in the delta.

## Game State Delta

Organize [`GameStateDelta`](game-state-deltas/GameStateDelta.ts) by entity and persistence operation. Multiple effects can change the same entity during a turn. They must contribute to the same delta, regardless of which gameplay operation produced them.

Each entity can have up to three collections.

| Operation | Naming convention    | Example          | Contents                                   |
| --------- | -------------------- | ---------------- | ------------------------------------------ |
| Insert    | `new<Entities>`      | `newShips`       | Complete entities to insert.               |
| Update    | `<entities>`         | `ships`          | A map of entity deltas keyed by entity ID. |
| Delete    | `removed<Entity>Ids` | `removedShipIds` | IDs of entities to remove.                 |

Introduce a collection only when the corresponding operation is needed.

Never introduce collections specific to a gameplay operation. For example, moving a resource changes its location in `resources`. Do not introduce `movedResources`.

### Defining entity deltas

Use [`EntityDelta`](game-state-deltas/EntityDelta.ts) to derive each entity delta from its domain model. The helper preserves the mandatory entity ID and makes the selected properties optional and writable.

```ts
export type PlayerDelta = EntityDelta<Player, "credits">

export type ResourceDelta = EntityDelta<Resource, "location">

export type PlanetDelta = EntityDelta<Planet, "metalDeposit" | "ownerPlayerId">

export type ShipDelta = EntityDelta<Ship, "x" | "y" | "navigation">
```

- Explicitly select only the properties that Turn Resolution can currently change. Reading the delta declaration should tell you exactly which properties Turn Resolution can modify.
- Add a property when introducing the first effect that can change it.
- Remove a property when removing the last effect that can change it.
- Always use `EntityDelta`, even when only one property can change.
- Define each delta in its own file under [`game-state-deltas/`](game-state-deltas/), with a `create` function that initializes the delta with only its ID.

```ts
export type ResourceDelta = EntityDelta<Resource, "location">

export const ResourceDelta = {
  create: (id: ResourceId): ResourceDelta => ({ id }),
}
```

### Applying changes to entity deltas

Use `getOrInsertComputed` with the delta's `create` function to accumulate changes to the same entity.

```ts
delta.resources.getOrInsertComputed(resourceId, ResourceDelta.create).location = { ...to }
```

- Update only the properties affected by the effect.
- Preserve changes previously recorded for other properties. Never replace an existing entity delta.
- Store the final value of each changed property. For example, `PlayerDelta.credits` contains the player's end-of-turn balance after construction costs and Trade Center income.
- Keep deltas independent of the database schema. Turn Processing owns the conversion from entity deltas to database updates.

## Contests

A contest selects one entry from a group of mutually exclusive outcomes. In the [order execution plan](effects/orderToExecutionPlan.ts), give competing [entries](models/ContestEntry.ts) the same contest ID. Put effects that depend on winning in the entry's `winningEffects`. Keep unconditional effects in the plan's `effects`.

[Contest resolution](effects/resolveContests.ts) groups entries by ID in encounter order. A sole entry wins without a random draw. Otherwise, the supplied generator selects one entry with equal probability. Only the winning entry contributes its effects to the turn.

## Fog of War

Fog of War is computed on the end of turn game state by applying the game state deltas to the start of turn game state and deriving the movement vectors. All observations are made from and on the end of turn game state.

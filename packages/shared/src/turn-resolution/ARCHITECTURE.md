# Turn Resolution

[`resolveTurn`](resolveTurn.ts) computes a `GameStateDelta` and each player's fog of war update for the next turn from the game state at the start of the turn and the orders submitted for that turn. Replay requires the same input order and initial random generator state.

The backend [Turn Processing worker](../../../backend/src/turn-processing/ARCHITECTURE.md) owns scheduling and persistence.

## Input assumptions

The caller must supply a consistent game state and validate orders against the game rules. Turn Resolution skips these checks. Invalid input can produce an incorrect delta or cause resolution to fail.

## How effects work

Turn Resolution uses [Game Rules](../game-rules/ARCHITECTURE.md) to convert orders, ships and buildings into [effects](effects/).

Turn Resolution computes all effects from the same turn-start state before applying any of them. A Trade Center built this turn starts generating income next turn. A ship that departs this turn moves only through its order. Automatic movement applies to ships already in transit at turn start.

Effects on the same entity accumulate. For example, construction costs and Trade Center income contribute to a single credit change for each player.

## Contests

A contest selects one entry from a group of mutually exclusive outcomes. In the [order execution plan](effects/orderToExecutionPlan.ts), give competing [entries](models/ContestEntry.ts) the same contest ID. Put effects that depend on winning in the entry's `winningEffects`. Keep unconditional effects in the plan's `effects`.

[Contest resolution](effects/resolveContests.ts) groups entries by ID in encounter order. A sole entry wins without a random draw. Otherwise, the supplied generator selects one entry with equal probability. Only the winning entry contributes its effects to the turn.

## Fog of War

Turn Resolution sets `GameStateDelta.nextTurn` when it creates the delta. Applying the delta produces the next [GameState](../domain/games/GameState.ts) with that turn number, no orders and the same instances of unchanged entities. [Fog of War](../fog-of-war/computeFogOfWarUpdates.ts) uses this state for scans and the observation turn. For surveys, Turn Resolution matches ships by ID and compares their positions at turn start and end. Only ships present at both times that changed position contribute a traveled segment.

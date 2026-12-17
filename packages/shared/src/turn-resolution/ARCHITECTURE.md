# Turn Resolution

[`resolveTurn`](resolveTurn.ts) computes a `GameStateDelta` from the game state at the start of the turn and the orders submitted for that turn. It is deterministic and free of side effects.

The backend [Turn Processing worker](../../../backend/src/turn-processing/ARCHITECTURE.md) owns scheduling and persistence.

## Input assumptions

The caller must supply a consistent game state and validate orders against the game rules. Turn Resolution skips these checks. Invalid input can produce an incorrect delta or cause resolution to fail.

## How effects work

[Effects](effects/) are internal to Turn Resolution. It uses [Game Rules](../game-rules/ARCHITECTURE.md) player inputs and game state into effects. Each effect handler updates the corresponding part of the `GameStateDelta`.

Turn Resolution computes all effects from the same turn-start state before applying any of them. A Trade Center built this turn starts generating income next turn. A ship that departs this turn moves only through its order. Automatic movement applies to ships already in transit at turn start.

Effects on the same entity accumulate. For example, construction costs and Trade Center income contribute to a single credit change for each player.

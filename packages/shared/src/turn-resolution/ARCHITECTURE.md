# Turn Resolution

[`resolveTurn`](resolveTurn.ts) computes a `GameStateDelta` from the game state at the start of the turn and the orders submitted for that turn. Replay requires the same input order and initial random generator state.

The backend [Turn Processing worker](../../../backend/src/turn-processing/ARCHITECTURE.md) owns scheduling and persistence.

## Input assumptions

The caller must supply a consistent game state and validate orders against the game rules. Turn Resolution skips these checks. Invalid input can produce an incorrect delta or cause resolution to fail.

## How effects work

Turn Resolution uses [Game Rules](../game-rules/ARCHITECTURE.md) to convert orders, ships and buildings into [effects](effects/). Each [order execution plan](effects/orderToExecutionPlan.ts) lists its unconditional effects and any contest entries. Each entry contains the effects to apply if it wins.

[Contest resolution](effects/resolveContests.ts) groups entries by contest ID in encounter order. A sole entry wins without a random draw. Otherwise, the supplied generator selects one entry with equal probability. Each ship that claims a planet has one entry in that planet's contest. Only the winning ship is consumed.

Turn Resolution computes all effects from the same turn-start state before applying any of them. A Trade Center built this turn starts generating income next turn. A ship that departs this turn moves only through its order. Automatic movement applies to ships already in transit at turn start.

Effects on the same entity accumulate. For example, construction costs and Trade Center income contribute to a single credit change for each player.

# Turn Resolution

[`resolveTurn`](resolveTurn.ts) computes a `GameStateDelta` and each player's fog of war update for the next turn from the game state at the start of the turn and the orders submitted for that turn. Replay requires the same input order and initial random generator state.

The backend [Turn Processing worker](../../../backend/src/turn-processing/ARCHITECTURE.md) owns scheduling and persistence.

## Input assumptions

The caller must supply a consistent game state and validate orders against the game rules. Turn Resolution skips these checks. Invalid input can produce an incorrect delta or cause resolution to fail.

## How effects work

Turn Resolution uses [Game Rules](../game-rules/ARCHITECTURE.md) to convert orders, ships and buildings into [effects](effects/).

Turn Resolution computes all effects from the same turn-start state before applying any of them. A Trade Center built this turn starts generating income next turn. A ship that departs this turn moves only through its order. Automatic movement applies to ships already in transit at turn start.

Each effect handler updates a working copy of the world and records the same change in the delta. A Mine requests the planet's metal density. Each Mine reads the deposit left by earlier Mines and adds one resource to the planet's inventory per unit extracted.

Effects on the same entity accumulate. For example, construction costs and Trade Center income contribute to a single credit change for each player.

## Contests

A contest selects one entry from a group of mutually exclusive outcomes. In the [order execution plan](effects/orderToExecutionPlan.ts), give competing [entries](models/ContestEntry.ts) the same contest ID. Put effects that depend on winning in the entry's `winningEffects`. Keep unconditional effects in the plan's `effects`.

[Contest resolution](effects/resolveContests.ts) groups entries by ID in encounter order. A sole entry wins without a random draw. Otherwise, the supplied generator selects one entry with equal probability. Only the winning entry contributes its effects to the turn.

## Fog of War

Compare the original and final ship positions to find movements. Compute observations from the final state. Inventory is visible only while the planet is in vision and is never part of an observation.

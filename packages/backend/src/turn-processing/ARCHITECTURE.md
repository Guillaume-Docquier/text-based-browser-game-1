# Turn processing

Turn Processing is the process via which turns that must be resolved are found and sent for resolution at the right time. This is different from Turn Resolution because it is game agnostic.

The backend worker in `packages/backend/src/turn-processing` owns Turn scheduling, persistence, and orchestration. The shared [Turn Resolution](../../../shared/src/turn-resolution/ARCHITECTURE.md) code in `packages/shared/src/turn-resolution` owns deterministic game state resolution. This separation follows [ADR 011](../../../../docs/architecture/decisions/011-turn-processing-in-worker-thread.md) and [ADR 007](../../../../docs/architecture/decisions/007-code-sharing.md).

The turn processing pipeline doesn't know much about how turns are resolved. It only knows what data to supply to the `resolveTurn` function and how to handle the state that comes out.

## Current orchestration

1. `TurnProcessor` works on 2 tables: `turnsTable` and `turnsProcessingTable`. When a turn is created, a row is inserted in both tables immediately.
1. `TurnProcessor` promotes closed Turns rows from `COLLECTING_ACTIONS` to `AWAITING_PROCESSING`. Turns can also be closed and their scheduling updated by unanimous Readiness via the `packages/backend/src/api/`.
1. Through `TurnsRepository`, the worker claims a turnsProcessing row by locking the row, moves the Turns row to `PROCESSING`, and loads the game state and random-generator state.
1. The worker then unlocks the turnsProcessing row after setting the processing startDate, which prevents other workers from processing it.
1. The worker calls `resolveTurn` with the game state and the restored random generator. It receives the world changes and each player's fog of war update for the next Turn, even when no player submitted orders.
1. [`saveProcessedTurn`](turns.repository.ts) marks `processedTurn` as `COMPLETED`, applies the world changes, resets Readiness, and creates `gameStateDelta.nextTurn` with the updated random-generator state. It saves the fog of war updates and queues the next Turn in the same transaction.

[Game start](../api/games/startGame.useCase.ts) and Turn Processing use [the same fog of war writes](../lib/db/fog-of-war/persistFogOfWarUpdates.ts). Each write replaces the player's visible ship IDs and updates only the stars and planets observed this Turn. Other bodies retain their last observation. A failed transaction leaves the previous world and observations intact.

The diagram shows the successful resolution path.

```mermaid
sequenceDiagram
        participant P3 as TurnProcessor
        participant P1@{ "type": "database" } as TurnsRepository
        participant P2@{ "type": "collections" } as resolveTurn
        loop every worker check
          P3->>P1: promote expired collecting Turns
          P3->>P1: claim queued AWAITING_PROCESSING Turn
          alt Turn found
            P1->>P3: game state and random-generator state
            P3->>P2: resolve Turn
            P2->>P3: game state delta and fog of war updates
            P3->>P1: save the world, fog of war updates and Turn transition together
          end
        end
```

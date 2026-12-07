# Turn processing

Turn Processing is the process via which turns that must be resolved are found and sent for resolution at the right time. This is different from Turn Resolution because it is game agnostic.

The backend worker in `packages/backend/src/turn-processing` owns Turn scheduling, persistence, and orchestration. The shared [Turn Resolution](../../../shared/src/turn-resolution/ARCHITECTURE.md) code in `packages/shared/src/turn-resolution` owns deterministic game state resolution. This separation follows [ADR 011](../../../../docs/architecture/decisions/011-turn-processing-in-worker-thread.md) and [ADR 007](../../../../docs/architecture/decisions/007-code-sharing.md).

The turn processing pipeline doesn't know much about how turns are resolved. It only knows what data to supply to the `resolveTurn` function and how to handle the state that comes out.

## Current orchestration

1. `TurnProcessor` works on 2 tables: `turnsTable` and `turnsProcessingTable`. When a turn is created, a row is inserted in both tables immediately.
1. `TurnProcessor` promotes closed Turns rows from `COLLECTING_ACTIONS` to `AWAITING_PROCESSING`. Turns can also be closed and their scheduling updated by unanimous Readiness via the `packages/backend/src/api/`.
1. Through `TurnsRepository`, the worker claims a turnsProcessing row by locking the row, moves the Turns row to `PROCESSING`, and loads the game state and random-generator state. The storage adapter supplies the accepted instructions for the game and turn, the final mine settings, the settled world including Sun deliveries, and the swarm target.
1. The worker then unlocks the turnsProcessing row after setting the processing startDate, which prevents other workers from processing it.
1. The worker calls `resolveTurn` with the game state and the restored random generator. Income, mining and ongoing flights continue when the turn has no orders.
1. In one transaction, the worker marks the Turn `COMPLETED`, applies the returned credit deltas, inserts completed buildings and newly launched ships, saves ship locations, trips and one haul leg per carried item that traveled, assigns claimed planets and consumes winning colony ships, saves each metal item and its reduced planetary deposit, applies each awarded item transfer with its new location and owner, records delivery provenance at the Sun, freezes source histories and replaces the four selected metals with each resolved alloy, deletes all accepted orders for that game and turn, saves final facts and buildings for planets in each participant’s current vision or surveyed on a traveled segment and resets Readiness. The resolver returns the shared outcome from earlier and newly awarded Sun deliveries. On success or a turn-100 loss, the worker stores the final turn and the final generator state, and labels new observations with that turn. Otherwise it opens the next planning turn, labels observations for it, and queues that turn with the carried random-generator state.

A failed save rolls back its effects and leaves the closed turn in `PROCESSING`. After confirming that the previous attempt has stopped, call `TurnsRepository.resetProcessingAttempt` for that game and turn. A fresh worker then claims the same accepted orders and saved generator state. Failure recovery policy is tracked in [#433](https://github.com/Guillaume-Docquier/text-based-browser-game-1/issues/433).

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
            P2->>P3: credit changes, building placements, and ship movements
            P3->>P1: complete Turn, settle effects and record the ending or queue the next Turn
          end
        end
```

# Turn Resolution

Turn Resolution computes Game State Deltas from the Game State and Player Actions. It is deterministic and free of side effects. It applies effects from turn-start buildings and submitted orders. Buildings constructed this turn start providing passive effects on the next turn.

The backend [Turn Processing worker](../../../backend/src/turn-processing/ARCHITECTURE.md) owns scheduling and persistence.

Game Rules translates buildings and orders into effects. Turn Resolution applies those effects to produce the deltas.

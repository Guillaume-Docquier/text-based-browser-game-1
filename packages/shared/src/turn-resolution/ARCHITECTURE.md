# Turn Resolution

Turn Resolution computes Game State Deltas from the turn-start Game State and its persisted Orders. It is deterministic and free of side effects. The backend [Turn Processing worker](../../../backend/src/turn-processing/ARCHITECTURE.md) owns scheduling and persistence.

Game Rules convert the existing buildings' passives and the submitted orders into Effects. Resolution applies those effects to player credit deltas and new buildings. Newly constructed buildings start providing passive effects on the following turn.

Order validation happens before persistence through pure Game Rules. Resolution assumes that persisted orders are valid. Construction effects can create any building type; the restriction on constructing Command Centers applies only to build-order validation.

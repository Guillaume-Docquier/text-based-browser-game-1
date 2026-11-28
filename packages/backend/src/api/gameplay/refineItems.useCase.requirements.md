# `refineItems` requirements

Next ID number: 0004

## Prefixes

| ID  | Stands for         |
| --- | ------------------ |
| REF | Refinery planning. |

## Requirements

| ID       | Requirement                                                                                                                                                                                                                                                                         |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REF-0001 | When an owner plans a refinement, select exactly four different metal items already in that colony’s private drop-off pile at turn start. Default the output to drop-off and allow pickup. The private preview identifies the refinery, the four inputs and the chosen output pile. |
| REF-0002 | When an item is reserved for release, loading or another refinery by that owner, reject a conflicting refinement without altering existing plans. Independent refineries can each refine four disjoint inputs in the same turn.                                                     |
| REF-0003 | When an owner cancels a pending refinement before planning closes, release the refinery and its four item reservations immediately. The metals remain in drop-off and can be used in another plan that turn.                                                                        |

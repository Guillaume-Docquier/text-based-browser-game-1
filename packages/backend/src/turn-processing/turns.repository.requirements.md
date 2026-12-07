# `saveProcessedTurn` requirements

Next ID number: 0003

## Prefixes

| ID   | Stands for                |
| ---- | ------------------------- |
| SAVE | Settled turn persistence. |

## Requirements

| ID        | Requirement                                                                                                                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SAVE-0001 | When a turn resolves, apply every valid Sun unloading order and all production, transport and refining awards before deciding the shared outcome. Item processing order and submission time cannot change which deliveries count. |
| SAVE-0002 | When a failed settlement is retried by a fresh worker, the closed turn's orders and saved generator state produce one set of awards and one committed generator advance.                                                          |

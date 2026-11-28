# `unloadItems` requirements

Next ID number: 0005

## Prefixes

| ID   | Stands for            |
| ---- | --------------------- |
| UNLD | Ship unload planning. |

## Requirements

| ID        | Requirement                                                                                                                                                                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UNLD-0001 | When a ship is stationed at a colony at turn start, its owner can use its action to unload selected distinct items already aboard. A visiting ship can unload only into private drop-off, and the planet owner’s ship can choose drop-off or public pickup. |
| UNLD-0002 | When a ship is stationed at the Sun, the same unload action delivers selected items into its single public drop-off pile. Every delivered item remains individually inspectable and permanently ineligible for pickup.                                      |
| UNLD-0003 | When the owner plans an unload, the private preview identifies the ship, selected cargo items and destination pile. Canceling before planning closes frees its action, keeps the selected items aboard and preserves the current load and speed.            |
| UNLD-0004 | When a ship unloads, loads a return shipment and departs, those actions require three different planning turns. A canceled Sun unload contributes no material, progress or points.                                                                          |

# `vision` requirements

Next ID number: 0003

## Prefixes

| ID  | Stands for      |
| --- | --------------- |
| VIS | Current vision. |

## Requirements

| ID       | Requirement                                                                                                                                                                                                                                                                   |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-0001 | When a body or ship is at most 3 LY from an owned planet or at most 1.5 LY from the current position of an owned ship, it is in that player’s current vision. Use the union of all the player’s sources, and keep every ship’s scan radius independent of its type and cargo. |
| VIS-0002 | When an owned ship travels during resolution, survey every planet at shortest distance at most 1.5 LY from the actual segment the ship traveled that turn, including endpoints and the exact radius boundary.                                                                 |

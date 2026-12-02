# `startGame` requirements

Next ID number: 0008

## Prefixes

| ID   | Stands for   |
| ---- | ------------ |
| STRT | Start match. |

## Requirements

| ID        | Requirement                                                                                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| STRT-0001 | When a match starts, each owned home planet has exactly one persisted command center on its center hex, and every unowned planet starts with an empty surface.                                          |
| STRT-0002 | When a match starts, each participating player receives the configured starting balance of 100 credits, including the only player in a solo match.                                                      |
| STRT-0003 | When a match starts, each home has one operating trade center on the first free surface hex alongside its command center.                                                                               |
| STRT-0004 | When a match starts, each participant owns exactly one transport stationed at their home planet with no cargo and no order.                                                                             |
| STRT-0005 | When a match starts, each home has one shipyard on a free permanent hex distinct from its command center and trade center. The command center can construct additional shipyards for 40 credits apiece. |
| STRT-0006 | When a new match starts, each player still starts with a transport. A scout becomes available through a shipyard build.                                                                                 |
| STRT-0007 | When a match starts, the public Dyson swarm at the Sun has zero progress and a target of 12 times its actual starting participant count. The target is fixed for that match.                            |

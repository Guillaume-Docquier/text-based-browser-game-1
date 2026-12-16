# `resolveTurn` requirements

Next ID number: 0028

## Prefixes

| ID   | Stands for                    |
| ---- | ----------------------------- |
| BSO  | Build Structure Order.        |
| CC   | Command Center.               |
| MINE | Mine.                         |
| MSO  | Move Ship Order.              |
| REF  | Refinery.                     |
| SHIP | Ship movement and stationing. |
| SY   | Shipyard.                     |
| TC   | Trade Center.                 |
| TR   | Turn Resolution, this module. |

## Requirements

| ID           | Requirement                                                                                                                                                                                           |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TR-BSO-0002  | A build order adds the building on the target planet hex.                                                                                                                                             |
| TR-BSO-0003  | A build order subtracts the credits cost from the submitting player's credits.                                                                                                                        |
| TR-BSO-0004  | A build order does not override other credit changes.                                                                                                                                                 |
| TR-BSO-0005  | A new building id is unique for that game.                                                                                                                                                            |
| TR-BSO-0006  | A new building id is deterministic.                                                                                                                                                                   |
| TR-CC-0007   | A Command Center costs 9 credits to build.                                                                                                                                                            |
| TR-MINE-0008 | A Mine costs 7 credits to build.                                                                                                                                                                      |
| TR-MSO-0012  | A Move Ship order sets the ship’s departure speed to 0.5 × √(thrust / mass) LY per turn.                                                                                                              |
| TR-MSO-0013  | On the departure turn, a Move Ship order moves the ship in a straight line from its stationed body's position toward the destination by the smaller of its speed and the distance to the destination. |
| TR-MSO-0014  | If the distance from the origin to the destination is less than or equal to the ship's speed, the ship ends the departure turn stationed at the destination.                                          |
| TR-MSO-0015  | If the distance from the origin to the destination exceeds the ship's speed, the ship ends the departure turn in transit from its original station to the ordered destination.                        |
| TR-MSO-0016  | A Move Ship order deducts the committed cost from the submitting player's credits once, on the departure turn.                                                                                        |
| TR-MSO-0017  | The cost deduction adds to all other credit changes for that player during the same turn.                                                                                                             |
| TR-REF-0009  | A Refinery costs 12 credits to build.                                                                                                                                                                 |
| TR-SHIP-0018 | A ship's speed is the maximum distance in light-years it can travel in one turn.                                                                                                                      |
| TR-SHIP-0019 | A ship stationed at the start of the turn without a Move Ship order remains stationed at the same body.                                                                                               |
| TR-SHIP-0020 | A ship moves at most once per turn, including the departure turn.                                                                                                                                     |
| TR-SHIP-0021 | A ship in transit retains its departure speed until it reaches its destination.                                                                                                                       |
| TR-SHIP-0022 | A ship in transit at the start of the turn moves in a straight line from its current position toward its destination by the smaller of its speed and the remaining distance at the start of the turn. |
| TR-SHIP-0023 | If a ship starts the turn in transit and the remaining distance at the start of the turn is less than or equal to its speed, it ends the turn stationed at the destination.                           |
| TR-SHIP-0024 | If a ship starts the turn in transit and the remaining distance at the start of the turn exceeds its speed, it ends the turn in transit with the same origin and destination.                         |
| TR-SHIP-0025 | A ship in transit at the start of the turn incurs no additional travel cost.                                                                                                                          |
| TR-SHIP-0026 | After each movement step, the ship’s x and y equal the endpoint of the segment it traveled that turn.                                                                                                 |
| TR-SHIP-0027 | On arrival, the ship’s x and y equal the destination’s exact position and the ship no longer has an active trip.                                                                                      |
| TR-SY-0010   | A Shipyard costs 10 credits to build.                                                                                                                                                                 |
| TR-TC-0001   | Every Trade Center gives its owner 5 credits.                                                                                                                                                         |
| TR-TC-0011   | A Trade Center costs 5 credits to build.                                                                                                                                                              |

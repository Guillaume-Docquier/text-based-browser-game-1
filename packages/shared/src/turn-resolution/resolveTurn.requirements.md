# `resolveTurn` requirements

Next ID number: 0028

## Prefixes

| ID   | Stands for                    |
| ---- | ----------------------------- |
| BSTO | Build Structure Order.        |
| CC   | Command Center.               |
| MINE | Mine.                         |
| MSHO | Move Ship Order.              |
| REF  | Refinery.                     |
| SHIP | Ship movement and stationing. |
| SY   | Shipyard.                     |
| TC   | Trade Center.                 |
| TR   | Turn Resolution, this module. |

## Requirements

| ID           | Requirement                                                                                                                                                                                                    |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TR-BSTO-0002 | A Build Structure order adds the building on the target planet hex.                                                                                                                                            |
| TR-BSTO-0003 | A Build Structure order deducts the credits cost from the submitting player's credits.                                                                                                                         |
| TR-BSTO-0004 | A Build Structure order credits deduction adds to all other credit changes for that player during the same turn.                                                                                               |
| TR-BSTO-0005 | A new building id is unique for that game.                                                                                                                                                                     |
| TR-BSTO-0006 | A new building id is deterministic.                                                                                                                                                                            |
| TR-CC-0007   | A Command Center costs 9 credits to build.                                                                                                                                                                     |
| TR-MINE-0008 | A Mine costs 7 credits to build.                                                                                                                                                                               |
| TR-MSHO-0012 | A Move Ship order sets the ship's departure speed to 0.5 × √(thrust / mass) LY per turn.                                                                                                                       |
| TR-MSHO-0014 | If the distance to the destination is less than or equal to the ship's speed, the ship ends the departure turn stationed at the destination with x and y equal to the destination's exact coordinates.         |
| TR-MSHO-0015 | If the distance to the destination exceeds the ship's speed, the ship moves at full speed in a straight line toward it on departure and enters transit from its original station to the ordered destination.   |
| TR-MSHO-0016 | A Move Ship order deducts the credits cost from the submitting player's credits.                                                                                                                               |
| TR-MSHO-0017 | A Move Ship order credits deduction adds to all other credit changes for that player during the same turn.                                                                                                     |
| TR-REF-0009  | A Refinery costs 12 credits to build.                                                                                                                                                                          |
| TR-SHIP-0019 | A ship stationed at the start of the turn without a Move Ship order remains stationed at the same body.                                                                                                        |
| TR-SHIP-0021 | A ship in transit retains its departure speed until it reaches its destination.                                                                                                                                |
| TR-SHIP-0023 | If a ship starts the turn in transit and the remaining distance is less than or equal to its speed, it ends the turn stationed at the destination with x and y equal to the destination's exact coordinates.   |
| TR-SHIP-0024 | If a ship starts the turn in transit and the remaining distance exceeds its speed, it moves at full speed in a straight line toward the destination and stays in transit with the same origin and destination. |
| TR-SHIP-0025 | A ship in transit at the start of the turn incurs no additional travel cost.                                                                                                                                   |
| TR-SY-0010   | A Shipyard costs 10 credits to build.                                                                                                                                                                          |
| TR-TC-0001   | Every Trade Center gives its owner 5 credits.                                                                                                                                                                  |
| TR-TC-0011   | A Trade Center costs 5 credits to build.                                                                                                                                                                       |

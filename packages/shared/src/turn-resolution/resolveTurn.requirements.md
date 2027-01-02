# `resolveTurn` requirements

Next ID number: 0070

## Prefixes

| ID   | Stands for                    |
| ---- | ----------------------------- |
| BSHO | Build Ship Order.             |
| BSTO | Build Structure Order.        |
| CC   | Command Center.               |
| CPO  | Claim Planet Order.           |
| CS   | Colony Ship.                  |
| FOW  | Fog of War.                   |
| MINE | Mine.                         |
| MSHO | Move Ship Order.              |
| PLNT | Planet.                       |
| REF  | Refinery.                     |
| RES  | Resource.                     |
| SHIP | Ship movement and stationing. |
| SS   | Scout Ship.                   |
| SY   | Shipyard.                     |
| TC   | Trade Center.                 |
| TCO  | Transfer Cargo Order.         |
| TR   | Turn Resolution, this module. |
| TS   | Transport Ship.               |

## Requirements

| ID           | Requirement                                                                                                                                                                                                    |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TR-BSHO-0028 | A Build Ship order adds the ship stationed at the Shipyard's planet.                                                                                                                                           |
| TR-BSHO-0029 | A Build Ship order deducts the credits cost from the submitting player's credits.                                                                                                                              |
| TR-BSHO-0030 | A Build Ship order credits deduction adds to all other credit changes for that player during the same turn.                                                                                                    |
| TR-BSHO-0031 | A new ship id is unique for that game.                                                                                                                                                                         |
| TR-BSHO-0032 | A new ship id is deterministic.                                                                                                                                                                                |
| TR-BSTO-0002 | A Build Structure order adds the building on the target planet hex.                                                                                                                                            |
| TR-BSTO-0003 | A Build Structure order deducts the credits cost from the submitting player's credits.                                                                                                                         |
| TR-BSTO-0004 | A Build Structure order credits deduction adds to all other credit changes for that player during the same turn.                                                                                               |
| TR-BSTO-0005 | A new building id is unique for that game.                                                                                                                                                                     |
| TR-BSTO-0006 | A new building id is deterministic.                                                                                                                                                                            |
| TR-CC-0007   | A Command Center costs 9 credits to build.                                                                                                                                                                     |
| TR-CPO-0036  | A Claim Planet order costs zero credits.                                                                                                                                                                       |
| TR-CPO-0037  | When multiple ships attempt to claim the same planet on the same turn, a ship wins the contest at random.                                                                                                      |
| TR-CPO-0038  | When multiple ships attempt to claim the same planet on the same turn, a ship wins the contest deterministically.                                                                                              |
| TR-CPO-0039  | When winning the contest, a Claim Planet order transfers ownership of the target planet to the player.                                                                                                         |
| TR-CPO-0040  | When winning the contest, a Claim Planet order adds a Command Center on area 1 of the target planet.                                                                                                           |
| TR-CPO-0041  | When winning the contest, a Claim Planet order consumes the ship that claimed the planet.                                                                                                                      |
| TR-CPO-0069  | When winning the contest, a Claim Planet order moves all cargo from the claiming ship to the claimed planet's inventory before consuming the ship.                                                             |
| TR-CS-0035   | A Colony Ship costs 50 credits to build.                                                                                                                                                                       |
| TR-CS-0052   | A Colony Ship has a scan range of 1.5 LY.                                                                                                                                                                      |
| TR-FOW-0042  | Resolving turn N returns a Fog of War Update for every player for turn N+1, even when no orders were submitted.                                                                                                |
| TR-FOW-0043  | Each planet owned after resolving turn N gives its owner vision of all stars, planets and ships within scan range of its center for turn N+1.                                                                  |
| TR-FOW-0044  | Each ship owned after resolving turn N gives its owner vision of all stars, planets and ships within scan range of its resulting position for turn N+1.                                                        |
| TR-FOW-0045  | A ship contributes a survey to its owner's Fog of War Update for turn N+1 if and only if it exists at both the start and end of turn N and moved during that turn.                                             |
| TR-FOW-0046  | A planet claimed during turn N becomes a scan source for its owner in the Fog of War Update for turn N+1.                                                                                                      |
| TR-FOW-0047  | A ship built during turn N becomes a scan source for its owner in the Fog of War Update for turn N+1.                                                                                                          |
| TR-FOW-0048  | A ship built during turn N is visible in the Fog of War Update for turn N+1 to each player whose scan coverage includes its position.                                                                          |
| TR-FOW-0049  | A ship consumed by a successful claim during turn N provides no scan coverage for turn N+1.                                                                                                                    |
| TR-FOW-0050  | A ship consumed by a successful claim during turn N is absent from every player's visible ship IDs for turn N+1.                                                                                               |
| TR-FOW-0055  | A building built during turn N is visible in the Fog of War Update for turn N+1 to each player whose scan coverage includes its planet's position.                                                             |
| TR-FOW-0056  | A planet claimed during turn N is visible in the Fog of War Update for turn N+1 to each player whose scan coverage includes its position.                                                                      |
| TR-FOW-0063  | A planet observed in the Fog of War Update for turn N+1 shows the metal deposit remaining after extraction during turn N.                                                                                      |
| TR-MINE-0008 | A Mine costs 7 credits to build.                                                                                                                                                                               |
| TR-MINE-0057 | Each Mine on an owned planet at the start of the turn extracts metal equal to the planet's metal density, up to the remaining deposit. The planet's metal deposit decreases by the amount extracted.           |
| TR-MINE-0058 | A Mine built during turn N does not extract metal during turn N.                                                                                                                                               |
| TR-MINE-0059 | When multiple Mines on a planet can extract more metal than the remaining deposit, their combined extraction equals the deposit at the start of the turn and the planet's metal deposit ends the turn at 0.    |
| TR-MINE-0060 | Each unit of metal extracted adds one new metal resource to the inventory of the planet where it was extracted.                                                                                                |
| TR-MINE-0064 | Mines on unowned planets do not extract metal.                                                                                                                                                                 |
| TR-MSHO-0012 | A Move Ship order sets the ship's departure speed to 0.5 × √(thrust / total mass) LY per turn using the ship's cargo after all transfers for that turn.                                                        |
| TR-MSHO-0014 | If the distance to the destination is less than or equal to the ship's speed, the ship ends the departure turn stationed at the destination with x and y equal to the destination's exact coordinates.         |
| TR-MSHO-0015 | If the distance to the destination exceeds the ship's speed, the ship moves at full speed in a straight line toward it on departure and enters transit from its original station to the ordered destination.   |
| TR-MSHO-0016 | A Move Ship order deducts the credits cost from the submitting player's credits.                                                                                                                               |
| TR-MSHO-0017 | A Move Ship order credits deduction adds to all other credit changes for that player during the same turn.                                                                                                     |
| TR-PLNT-0051 | An owned planet has a scan range of 3 LY.                                                                                                                                                                      |
| TR-REF-0009  | A Refinery costs 12 credits to build.                                                                                                                                                                          |
| TR-RES-0061  | A new resource id is unique for that game.                                                                                                                                                                     |
| TR-RES-0062  | A new resource id is deterministic.                                                                                                                                                                            |
| TR-RES-0068  | Each unit of metal has a mass of 1.                                                                                                                                                                            |
| TR-SHIP-0019 | A ship stationed at the start of the turn without a Move Ship or Claim Planet order remains stationed at the same body.                                                                                        |
| TR-SHIP-0021 | A ship in transit retains its departure speed until it reaches its destination.                                                                                                                                |
| TR-SHIP-0023 | If a ship starts the turn in transit and the remaining distance is less than or equal to its speed, it ends the turn stationed at the destination with x and y equal to the destination's exact coordinates.   |
| TR-SHIP-0024 | If a ship starts the turn in transit and the remaining distance exceeds its speed, it moves at full speed in a straight line toward the destination and stays in transit with the same origin and destination. |
| TR-SHIP-0025 | A ship in transit at the start of the turn incurs no additional travel cost.                                                                                                                                   |
| TR-SHIP-0067 | A ship's total mass equals its empty mass plus the mass of its cargo.                                                                                                                                          |
| TR-SS-0034   | A Scout Ship costs 10 credits to build.                                                                                                                                                                        |
| TR-SS-0053   | A Scout Ship has a scan range of 2.5 LY.                                                                                                                                                                       |
| TR-SY-0010   | A Shipyard costs 10 credits to build.                                                                                                                                                                          |
| TR-TC-0001   | Every Trade Center gives its owner 5 credits.                                                                                                                                                                  |
| TR-TC-0011   | A Trade Center costs 5 credits to build.                                                                                                                                                                       |
| TR-TCO-0065  | A Transfer Cargo order moves each selected resource from the source inventory to the destination inventory.                                                                                                    |
| TR-TCO-0066  | A Transfer Cargo order costs zero credits.                                                                                                                                                                     |
| TR-TS-0033   | A Transport Ship costs 20 credits to build.                                                                                                                                                                    |
| TR-TS-0054   | A Transport Ship has a scan range of 1.5 LY.                                                                                                                                                                   |

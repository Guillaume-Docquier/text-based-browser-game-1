# `resolveTurn` requirements

Next ID number: 0012

## Prefixes

| ID   | Stands for                    |
| ---- | ----------------------------- |
| BSO  | Build Structure Order.        |
| CC   | Command Center.               |
| MINE | Mine.                         |
| REF  | Refinery.                     |
| SY   | Shipyard.                     |
| TC   | Trade Center.                 |
| TR   | Turn Resolution, this module. |

## Requirements

| ID           | Requirement                                                                    |
| ------------ | ------------------------------------------------------------------------------ |
| TR-BSO-0002  | A build order adds the building on the target planet hex.                      |
| TR-BSO-0003  | A build order subtracts the credits cost from the submitting player's credits. |
| TR-BSO-0004  | A build order does not override other credit changes.                          |
| TR-BSO-0005  | A new building id is unique for that game.                                     |
| TR-BSO-0006  | A new building id is deterministic.                                            |
| TR-CC-0007   | A Command Center costs 9 credits to build.                                     |
| TR-MINE-0008 | A Mine costs 7 credits to build.                                               |
| TR-REF-0009  | A Refinery costs 12 credits to build.                                          |
| TR-SY-0010   | A Shipyard costs 10 credits to build.                                          |
| TR-TC-0001   | Every Trade Center gives its owner 5 credits.                                  |
| TR-TC-0011   | A Trade Center costs 5 credits to build.                                       |

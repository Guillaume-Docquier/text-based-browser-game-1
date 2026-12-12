# `resolveTurn` requirements

Next ID number: 0009

## Prefixes

| ID   | Stands for                    |
| ---- | ----------------------------- |
| BLD  | Building construction.        |
| MINE | Mine.                         |
| REF  | Refinery.                     |
| SY   | Shipyard.                     |
| TC   | Trade Center.                 |
| TR   | Turn Resolution, this module. |

## Requirements

| ID           | Requirement                                                                    |
| ------------ | ------------------------------------------------------------------------------ |
| TR-BLD-0002  | A build order adds the building on the target planet hex.                      |
| TR-BLD-0003  | A build order subtracts the credits cost from the submitting player's credits. |
| TR-BLD-0004  | A build order cannot build a Command Center.                                   |
| TR-MINE-0007 | A Mine costs 7 credits to build.                                               |
| TR-REF-0008  | A Refinery costs 12 credits to build.                                          |
| TR-SY-0006   | A Shipyard costs 10 credits to build.                                          |
| TR-TC-0001   | Every Trade Center gives its owner 5 credits.                                  |
| TR-TC-0005   | A Trade Center costs 5 credits to build.                                       |

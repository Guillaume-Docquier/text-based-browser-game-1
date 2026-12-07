# `transportPoints` requirements

Next ID number: 0004

## Prefixes

| ID   | Stands for                     |
| ---- | ------------------------------ |
| HAUL | Transport contribution points. |

## Requirements

| ID        | Requirement                                                                                                                                                                                                                             |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HAUL-0001 | When a delivered metal has positive recorded hauling distance, allocate its one transport point among its haulers in proportion to their actual recorded LY for that item.                                                              |
| HAUL-0002 | When a delivered alloy has positive weighted distance, allocate its six transport points in proportion to each hauler’s recorded LY across its component histories plus the hauler's LY on the alloy multiplied by its component count. |
| HAUL-0003 | When a delivery has no positive hauling distance, allocate its whole transport pool to the delivering ship’s owner. Other delivered items in the same turn use their own histories independently.                                       |

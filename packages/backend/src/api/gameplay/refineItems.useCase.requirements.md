# `refineItems` requirements

Next ID number: 0004

## Prefixes

| ID  | Stands for         |
| --- | ------------------ |
| REF | Refinery planning. |

## Requirements

| ID       | Requirement                                                                                                                                                                                                                                    |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REF-0001 | A refinery owner chooses distinct metals they own in its warehouse at turn start. The recipe sets the required count. The private order records the refinery, inputs and output ownership. The output defaults to the owner and may be public. |
| REF-0002 | When an item is reserved for release, loading or another refinery by that owner, reject a conflicting refinement without altering existing plans. Independent refineries can each refine four disjoint inputs in the same turn.                |
| REF-0003 | Canceling a refinement frees the refinery and its selected metals immediately. The metals retain their warehouse location and owner.                                                                                                           |

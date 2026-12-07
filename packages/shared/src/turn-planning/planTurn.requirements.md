# `planTurn` requirements

Next ID number: 0012

## Prefixes

| ID   | Stands for     |
| ---- | -------------- |
| PLAN | Turn planning. |

## Requirements

| ID        | Requirement                                                                                                                                                |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PLAN-0001 | Any submission order of compatible instructions gives each accepted order the same effects and reservations and leaves the same available credits.         |
| PLAN-0002 | A candidate can reserve only the remaining credits, an unused actor and an unreserved surface site. Canceling an accepted order releases its reservations. |
| PLAN-0003 | Buildings, ships, locations, ownership and income produced by pending orders become usable on the following turn.                                          |
| PLAN-0004 | Ship-first and destination-first choices admit the same movement. Its quote uses departure cargo and previews the same first segment as settlement.        |
| PLAN-0005 | An owned building offers the actions and production choices in its definition. A completed order for an unlisted choice fails.                             |
| PLAN-0006 | A stationed colony ship can reserve a claim on an unowned planet. Ship consumption, planet ownership and center placement depend on the same claim.        |
| PLAN-0007 | Only accepted orders for the requested game, player and turn appear in the plan and reserve its resources.                                                 |
| PLAN-0008 | Refining lists eligible owned metals at the refinery. Items selected in the current draft remain available for removal when the recipe limit is reached.   |
| PLAN-0009 | A refinery uses its building's recipe count for input choices, validation and alloy creation. An existing alloy retains its original components.           |
| PLAN-0010 | A load reserves the ship action, the selected items and one cargo slot per item. Only a public item's transfer requires a claim.                           |
| PLAN-0011 | A home unload offers owner or public custody. A visitor delivers to the colony owner. The Sun offers public delivery and keeps delivered items.            |

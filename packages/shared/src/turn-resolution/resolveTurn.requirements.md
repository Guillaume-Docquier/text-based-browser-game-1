# `resolveTurn` requirements

Next ID number: 0027

## Prefixes

| ID  | Stands for                    |
| --- | ----------------------------- |
| TR  | Turn Resolution, this module. |

## Requirements

| ID      | Requirement                                                                                                                                                                                                                                                         |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TR-0001 | When a turn has no eligible automatic effects, trips in progress or submitted orders, resolving it preserves the supplied game state.                                                                                                                               |
| TR-0002 | Resolving an empty turn preserves the random generator state.                                                                                                                                                                                                       |
| TR-0003 | When a turn resolves, each trade center present at turn start earns 10 credits for its planet’s owner, added once to that player’s global credit balance.                                                                                                           |
| TR-0004 | When trade-center income is the only effect of a turn, resolution preserves the random generator state.                                                                                                                                                             |
| TR-0005 | When the turn resolves, construct each still-submitted building once at its chosen hex and charge its owner once. It first provides its capability on the next turn.                                                                                                |
| TR-0006 | When a turn resolves a submitted move, charge the full price once and travel the first segment during that turn. Each subsequent turn travels up to the departure speed on the same direct route and stops at the destination on the final segment.                 |
| TR-0007 | When the ship’s departure load changes its travel distance, use the actual segment traveled with that load. Every ship type retains the same 1.5 LY survey radius and the final segment stops at the destination.                                                   |
| TR-0008 | When a valid shipbuild resolves, charge its owner once and station one individually selectable empty ship of the ordered type at that yard’s planet. The ship first accepts an order on the next turn.                                                              |
| TR-0009 | When one or more valid claims remain for an unowned planet at resolution, choose one winning ship with a seeded fair draw independent of submission order. Consume only that ship and leave each unsuccessful ship stationed there.                                 |
| TR-0010 | When a claim succeeds, assign the winner as the planet’s sole owner and place one command center on its center hex. Its owner can first use the command center during the following turn.                                                                           |
| TR-0011 | When a turn resolves, each eligible mine extracts up to its planet’s metal production from the shared remaining deposit. Total extraction cannot exceed the remaining deposit or make it negative.                                                                  |
| TR-0012 | When metal is extracted, each unit becomes one identifiable mass-one metal item in the warehouse with the owner selected for that mine and its producer recorded. Its first eligible turn for another order is the following turn.                                  |
| TR-0013 | When a deposit is exhausted, it remains at zero and its mine retains its hex. A mine in any starting home system or in Sol produces no metal.                                                                                                                       |
| TR-0014 | When a release resolves, make only the selected owned warehouse items public, preserving identities and contributors. Other players can first load them on N+1.                                                                                                     |
| TR-0015 | When different players request the same public warehouse item, choose one eligible requesting ship at random for that item independently of submission time. Load uncontested items that still fit even if another selected item was lost.                          |
| TR-0016 | When a load resolves, move only the awarded items from the warehouse to the ship, preserving identity and history. Increase departure mass only by those items’ mass, so the next trip uses the new speed.                                                          |
| TR-0017 | When an unload resolves, move only its selected items with identities and contributor history intact. Remove their mass from the ship and use the resulting mass for its next move. Incoming items at a colony can first be targeted on the following turn.         |
| TR-0018 | When a ship travels a resolved segment of X LY, append that actual distance for the ship’s owner to the history of each individual item that was aboard during that travel. Detours, repeated legs and the clamped last segment all count.                          |
| TR-0019 | When several items share a trip, each records its own actual LY independently of shipment size, other cargo or previous history. At refinement an alloy begins its own history and its source histories are retained as they were.                                  |
| TR-0020 | When a valid refinement resolves, consume only the recipe's distinct selected owned metals and create one identifiable alloy with the chosen owner. Inputs delivered or mined during N and alloy produced during N first become eligible for another action on N+1. |
| TR-0021 | When a ship carries an alloy after refinement, append its actual LY only to that alloy’s own history. Its component histories stay as recorded at refinement.                                                                                                       |
| TR-0022 | An uncontested accepted order settles with its previewed price and effects. Adding, removing or reordering compatible orders preserves those effects and the identities of ships and buildings created by that order.                                               |
| TR-0023 | Resolve contested planets in planet ID order before contested public items in item ID order. Replaying the same closed turn with the same generator state yields the same awards and next generator state.                                                          |
| TR-0024 | When a turn closes, count Sun deliveries through that turn, including its new deliveries, against the swarm target. Resolve the match ending even if no orders were submitted.                                                                                      |
| TR-0025 | Only instructions for the resolving game and turn can change the world.                                                                                                                                                                                             |
| TR-0026 | When supplied instructions conflict, process them in accepted order ID order against the player's remaining turn-start credits and reservations. A skipped instruction uses neither.                                                                                |

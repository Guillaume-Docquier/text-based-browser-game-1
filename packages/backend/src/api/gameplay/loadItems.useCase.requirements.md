# `loadItems` requirements

Next ID number: 0005

## Prefixes

| ID   | Stands for          |
| ---- | ------------------- |
| LOAD | Ship load planning. |

## Requirements

| ID        | Requirement                                                                                                                                                                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LOAD-0001 | When a ship is stationed at a colony at turn start, its owner may use that ship’s action to select individual items already in an eligible pile. A visiting ship can load only from pickup; a colony owner’s ship can load from either pile.                    |
| LOAD-0002 | When the owner plans a load, show that ship, the exact selected items, their source piles and the planned slot usage privately. Select at least one distinct eligible item and no more than the ship’s free cargo slots. Each metal or alloy occupies one slot. |
| LOAD-0003 | When a player has already committed an item to a pending order, reject another commitment for that same item by that player while preserving their other orders. Items produced, released or unloaded on N are first eligible to load on N+1.                   |
| LOAD-0004 | When an owner cancels a pending load before planning closes, release that ship’s action, planned slots and item requests immediately. Other ships remain eligible and no mass or cargo changes until a valid load resolves.                                     |

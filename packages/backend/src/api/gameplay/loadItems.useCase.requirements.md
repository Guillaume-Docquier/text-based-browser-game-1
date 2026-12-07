# `loadItems` requirements

Next ID number: 0005

## Prefixes

| ID   | Stands for          |
| ---- | ------------------- |
| LOAD | Ship load planning. |

## Requirements

| ID        | Requirement                                                                                                                                                                                                                                   |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LOAD-0001 | At a colony, a stationed ship can load public warehouse items and items its player owns. The player gains ownership of each awarded public item.                                                                                              |
| LOAD-0002 | A pending load privately identifies the ship and selected warehouse items. Each distinct item requires one free cargo slot.                                                                                                                   |
| LOAD-0003 | When a player has already committed an item to a pending order, reject another commitment for that same item by that player while preserving their other orders. Items produced, released or unloaded on N are first eligible to load on N+1. |
| LOAD-0004 | When an owner cancels a pending load before planning closes, release that ship’s action, planned slots and item requests immediately. Other ships remain eligible and no mass or cargo changes until a valid load resolves.                   |

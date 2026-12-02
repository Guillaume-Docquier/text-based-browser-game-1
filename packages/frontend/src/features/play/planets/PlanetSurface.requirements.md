# `PlanetSurface` requirements

Next ID number: 0007

## Prefixes

| ID   | Stands for              |
| ---- | ----------------------- |
| SURF | Planet surface display. |

## Requirements

| ID        | Requirement                                                                                                                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SURF-0001 | When the player reloads or reopens a surface, when building records arrive in a different order, or when a building occupies an empty hex, all existing hexes retain their positions relative to the center.             |
| SURF-0002 | When a player inspects a trade center, its dedicated art and income per turn identify the building, and after resolution its owner can see the increased balance.                                                        |
| SURF-0003 | When a planning turn is open, the owner of a planet at turn start can use its existing command center to select a constructible building and an empty surface hex. A command center cannot be selected for construction. |
| SURF-0004 | When a player inspects a built ship, the same shared type template supplies thrust, empty mass, capacity and current speed as for a starting ship of that type. A shipyard uses dedicated shipyard hex art.              |
| SURF-0005 | When an owner constructs a mine for 15 credits, it occupies the chosen permanent site with dedicated mine artwork. A mine first extracts on a turn when it exists at turn start.                                         |
| SURF-0006 | When a refinery is built for 25 credits, it occupies its permanent site with dedicated refinery art. A refinery present at turn start may receive one order from its owner and stays idle without an order.              |

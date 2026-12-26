# `computeFogOfWarUpdates` requirements

Next ID number: 0015

In these requirements, "metal production" refers to [Metal Density](../../../../docs/glossary.md), the extraction rate of one Mine. The UI uses Metal Production for the combined output of all Mines after applying the deposit limit.

## Prefixes

| ID   | Stands for                 |
| ---- | -------------------------- |
| FOW  | Fog of War, this module.   |
| PLNT | Planet observations.       |
| SCAN | Scan coverage and surveys. |
| SHIP | Visible ships.             |
| STAR | Star observations.         |

## Requirements

| ID            | Requirement                                                                                                                                                                              |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FOW-0001      | When there are no ship movements, each player receives a Fog of War Update containing observations of all stars and planets in their vision and the IDs of all visible ships.            |
| FOW-0002      | When there are no ship movements, every observation has `visibleAtObservation` set to `true`.                                                                                            |
| FOW-0003      | Each observation's `observedTurn` equals the turn number of the supplied game state.                                                                                                     |
| FOW-PLNT-0012 | Each planet observation contains the planet's name, preset, owner, biome, exact area, metal production, remaining metal deposit and complete building list from the supplied game state. |
| FOW-SCAN-0004 | An owned planet provides scan coverage wherever the distance from its center is less than or equal to its scan range.                                                                    |
| FOW-SCAN-0005 | An owned ship provides scan coverage wherever the distance from its current position is less than or equal to its scan range.                                                            |
| FOW-SCAN-0006 | A planet or ship the player does not own provides no scan coverage.                                                                                                                      |
| FOW-SCAN-0007 | A moving ship surveys a star or planet for its owner when the shortest distance to the traveled segment is at most the ship's scan range.                                                |
| FOW-SCAN-0008 | When multiple scan sources or surveys observe the same body, the player's Fog of War Update contains exactly one observation of that body.                                               |
| FOW-SCAN-0009 | An observation of a surveyed body outside the player's vision has `visibleAtObservation` set to `false`.                                                                                 |
| FOW-SCAN-0010 | An observation of a surveyed body in the player's vision has `visibleAtObservation` set to `true`.                                                                                       |
| FOW-SCAN-0011 | Each player's Fog of War Update contains exactly one observation marked visible for each star and planet in their vision, including their own planets.                                   |
| FOW-SHIP-0013 | Each player's Fog of War Update contains exactly the IDs of ships within their scan coverage, including their own ships, without duplicates.                                             |
| FOW-STAR-0014 | Each star observation contains the star's name and preset from the supplied game state.                                                                                                  |

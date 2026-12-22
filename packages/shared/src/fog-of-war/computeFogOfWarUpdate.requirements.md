# `computeFogOfWarUpdate` requirements

Next ID number: 0015

## Prefixes

| ID   | Stands for                 |
| ---- | -------------------------- |
| PLNT | Planet observations.       |
| SCAN | Scan coverage and surveys. |
| SHIP | Visible ships.             |
| STAR | Star observations.         |
| VIS  | Visibility in Fog of War.  |

## Requirements

| ID            | Requirement                                                                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-0001      | When there are no movements, Visibility returns observations of all bodies in vision and the visible ship IDs for every player.                       |
| VIS-0002      | When there are no movements, every observation has visibleAtObservation: true.                                                                        |
| VIS-0003      | Each observation's `observedTurn` equals the supplied turn number.                                                                                    |
| VIS-PLNT-0012 | Each planet observation includes its supplied name, preset, owner, biome, exact area, metal production, remaining deposit and complete building list. |
| VIS-SCAN-0004 | An owned planet provides scan coverage wherever the distance from its center is less than or equal to its scan range.                                 |
| VIS-SCAN-0005 | An owned ship provides scan coverage wherever the distance from its current position is less than or equal to its scan range.                         |
| VIS-SCAN-0006 | A planet or ship the player does not own provides no scan coverage.                                                                                   |
| VIS-SCAN-0007 | A moving ship surveys a star or planet for its owner when the shortest distance to the traveled segment is at most the ship's scan range.             |
| VIS-SCAN-0008 | Multiple scan sources or surveys observing the same body produce one observation per player.                                                          |
| VIS-SCAN-0009 | A surveyed body outside the player's vision has visibleAtObservation: false.                                                                          |
| VIS-SCAN-0010 | A surveyed body in the player's vision has visibleAtObservation: true.                                                                                |
| VIS-SCAN-0011 | Each player receives one observation marked visible for each body in vision, including their own.                                                     |
| VIS-SHIP-0013 | Each player receives exactly the IDs of ships within their scan coverage, including their own ships, without duplicates.                              |
| VIS-STAR-0014 | Each star observation includes its supplied name and preset.                                                                                          |

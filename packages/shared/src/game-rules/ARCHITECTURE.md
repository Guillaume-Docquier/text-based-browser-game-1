# Game Rules

Game Rules defines game mechanics and balance. It converts orders, building passives and ships in transit into effects.

[Turn Resolution](../turn-resolution/ARCHITECTURE.md) applies these effects to a `GameStateDelta`. A new order or building can reuse existing effects without changes to Turn Resolution.

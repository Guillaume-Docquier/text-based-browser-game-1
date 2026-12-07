# Turn Resolution

`resolveTurn` takes the authoritative turn-start world, accepted instructions, final mine settings, swarm target and seeded generator. It returns the changes to persist and the match outcome. The [Turn Processing worker](../../../backend/src/turn-processing/ARCHITECTURE.md) loads the closed turn and commits those changes with the advanced generator state.

Resolution evaluates each player's instructions with the same order rules and reservations as planning. Each instruction reads the turn-start state. Resolution awards unconditional effects directly. For planet claims it groups the effects by planet and contender so the winning player settles the planet, places the command center and consumes the colony ship together. It awards public warehouse items independently. Contests run in planet ID order followed by item ID order. A sole contender wins without a draw. A contested target uses one seeded draw among contenders sorted by player ID for planets or ship ID for items.

The awarded effects supply prices, sites, ship types, stations, inventory transfers and refinery output. Each new building uses its accepted order's ID. Each new ship ID includes the owner's public seat, the turn and the yard's ordinal among that owner's turn-start buildings with shipbuilding capability. Compatible orders can be added or removed without changing either identity.

Departures take the first segment from the movement effect. Ships already underway take the next segment of the route saved at departure. Resolution records the actual distance for every item aboard at turn start and surveys the planets within range of the segment. Arrival supplies the destination station.

Turn-start buildings earn income and extract metal according to their definitions. Mines use their final saved ownership setting and draw from their planet's shared deposit in hex order. Newly produced items retain their origin and producer. Each refined alloy retains its component histories and starts its own haul history.

Sun transfers record the delivering player and turn on the item. Resolution combines deliveries through the closed turn with its new deliveries to compute progress and the match ending. The next player view derives contribution scores from these recorded items with the shared scoring rules.

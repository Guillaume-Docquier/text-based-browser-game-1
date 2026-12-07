# 28 · Model warehouse ownership and logistics

This task follows [27 · Shared planning](27-orders-effects-and-planning.md). It owns shared inventory rules, item persistence, world projection and the logistics inputs to planning. [Warehouse ownership and visibility](ARCHITECTURE.md#warehouse-ownership-and-visibility)

Replace the colony's drop-off and pickup piles with one warehouse and explicit item ownership. Preserve the original [load](../issues/17-load-selected-items-onto-a-ship.md), [unload](../issues/18-unload-selected-items-from-a-ship.md) and [refining](../issues/20-refine-metal-into-alloy.md) gameplay through the new model.

## Acceptance

- Persist each item's location and player or public ownership. Project visible warehouse contents separately from the viewer's authority to use them. Preserve item identity, source, producer, component and hauling records. Outside current vision, warehouse and cargo contents leave no remembered inventory. Preserve the public Sun exception.
- Complete the shared choices, reservations, claims and effects for load, unload, release and refining. Reuse one item-transfer operation for both sides of a move. The refinery lists eligible owned inputs, keeps draft selections removable and excludes wrong material, incoming items and items committed to another action. Derive the input count from the recipe throughout.
- A visiting ship's unload delivers to the colony owner. A winning public pickup awards ownership to the hauler. At home, the owner can unload to owned or public inventory. Release makes selected owned items public at settlement. Delivery to the Sun removes the items from future pickup and retains scoring provenance.
- Replace mine pile selection with a persistent choice of owner or public for future output. Apply the corresponding choice to refinery output. A setting change consumes no action and leaves existing items alone. Newly extracted, refined, delivered or released items become eligible on the following turn.
- Demonstrate a two-player handoff, a partial public pickup, and a restart with intact ownership and item histories. Align the inventory terms in the project glossary and the scoped implementation docs when the live model changes.

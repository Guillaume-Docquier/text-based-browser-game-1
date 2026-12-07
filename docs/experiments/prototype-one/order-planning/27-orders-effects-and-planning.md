# 27 · Define orders, effects and shared planning

This task follows the [completed first spike](../PROGRESS.md) and owns the shared domain and turn planning contracts. [Orders, reservations and effects](ARCHITECTURE.md#orders-reservations-and-effects)

Give the browser, API and resolver one vocabulary for player choices and their consequences. Reuse the spike's domain calculations, including exact credit arithmetic, route quotes, trip positions and surface sites.

## Acceptance

- Define a data-only order union discriminated by `type`. Cover movement, load, unload, construction, shipbuilding, colonization, release and refining. Model submissions and accepted orders with the identity and turn boundary in the architecture. An incomplete editor selection can request choices before it can form a complete order.
- Define building capabilities, passive effects, ship parameters and recipes once. A shipyard grants a production action with eligible ship choices. A refinery grants a recipe with its input count and output. A trade center declares its income. Make the descriptions, action discovery and gameplay calculations consume those definitions.
- Implement shared evaluation for movement, colonization, construction and shipbuilding. Expose their input choices, reservations, exact or conditional effects, and reasons a completed candidate cannot be submitted. Task 28 supplies the inventory operations through the same boundaries.
- Planning uses turn-start facts, the player's accepted instructions and the current selection. Verify that all permutations of compatible orders yield equivalent effects and reservations, that overspending and duplicate use are rejected, and that canceling restores only the released capacity. A planned ship or building grants its first action next turn.
- Exercise the rule from each consumer's perspective. A loaded ship's quote includes the same cost, travel time and first segment a resolver can use. Granting a known building action to another definition exposes its existing choices without a new building-identity condition in the planner.

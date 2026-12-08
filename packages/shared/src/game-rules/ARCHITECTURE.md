# Game rules

This module owns the typed orders, effects and calculations that describe gameplay. Import each definition from its file under `shared/game-rules/`. The module's only workspace dependency is the shared domain, which defines settled facts such as ship stations, trips, buildings, item histories and ownership.

[OrderRules](orderRules.ts) evaluates one instruction against the supplied turn-start facts, available credits and reservations. It returns the reservations and effects of success, including any claims. [InventoryRules](inventoryRules.ts) uses the same item eligibility and recipe for partial choices and completed orders. Building definitions supply granted actions, passive income and extraction capability. Ship definitions supply thrust, empty mass and cargo capacity.

Turn planning supplies one player's visible facts and accepted orders to build choices and previews. Turn resolution supplies authoritative facts, awards contested claims, applies the winning effects and advances the world. Both use the same travel calculation for a departure. The planet overview and resolution use [planetIncome](planetIncome.ts) with settled buildings and the active building definitions. Resolution combines the per-planet amounts by turn-start owner.

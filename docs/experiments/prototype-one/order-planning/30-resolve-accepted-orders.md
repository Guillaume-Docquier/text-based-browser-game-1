# 30 · Resolve accepted instructions through shared effects

This task follows [27 · Shared planning](27-orders-effects-and-planning.md), [28 · Warehouse ownership](28-warehouse-ownership.md) and [29 · Private planning state](29-private-planning-state.md). It owns shared turn resolution, worker input and atomic persistence. [Module boundaries](ARCHITECTURE.md#module-boundaries)

Replace paths that separately interpret pending orders with resolution through the shared rules. Keep the worker responsible for loading a closed turn and persisting its outcome.

## Acceptance

- Read all players' accepted instructions from the single `orders` table by game and turn. Decode their typed JSONB payloads and load final saved settings, authoritative turn-start world and saved generator state. Derive effects for every order family through the same domain operations used for preview. A selected order's price and effects are invariant under permutations of compatible orders.
- Compare each uncontested order's preview with settlement, including fractional travel charges, the first segment, the exact construction site, launched ship type and station, selected items, new ownership, refinery inputs and output. Charge departures exactly once and keep departure speed through arrival. Apply new income, ownership, items and capabilities to subsequent planning turns.
- Settle planet contests per planet and public pickups per item in a stable order. Give an uncontested claim its full effect. Only the winning colony ship is consumed. Losing one requested item leaves other awards intact. Replay the same closed state and generator state, including a reordered list of the same instructions, and obtain identical awards and world changes.
- Preserve automatic income, finite deposits, ongoing movement, segment surveys, haul histories, deliveries, progress, scoring and match endings. Apply saved mine settings at closure. A turn with zero orders still advances these systems. Use the existing score and observation rules for results visible in the next view.
- Verify retry and restart at the worker boundary. A turn persists its world changes, claim outcomes and next generator state once. Isolate scheduling, transactions and storage from the pure rule functions.

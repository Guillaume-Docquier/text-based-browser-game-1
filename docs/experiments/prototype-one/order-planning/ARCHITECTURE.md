# Prototype 1 follow-up · Orders, previews and turn resolution

This architecture was implemented and verified on `codex/prototype-one-experiment`. The [original match rules](../issues/00-prototype-one-epic-and-match-rules.md) describe the playable baseline. The follow-up changes how the game represents orders and warehouse ownership, how play tabs receive updates, and how players see their plans. The [run record](README.md) tracks acceptance of increments 27–34.

## Module boundaries

The same pure game rule describes what an order needs and what happens if it succeeds. Planning applies that rule using facts available to one player. Resolution applies it to the closed turn and settles claims with all participants present.

```mermaid
flowchart TB
    UI["Frontend · visible editor, map, HUD and inspectors"]
    API["Backend API · player projection, mutations and subscriptions"]
    Worker["Backend turn processor · load closed turn and save outcome"]
    Plan["Shared turn planning · choices, reservations and previews"]
    Resolve["Shared turn resolution · award claims and advance the world"]
    Rules["Shared game rules · orders, capabilities, recipes and effects"]
    Orders[("PostgreSQL · one orders table")]
    UI -->|"Submit, cancel or save a setting over HTTP"| API
    API -->|"Turn-start player view"| UI
    API -->|"Private planning SSE and separate public turn-state SSE"| UI
    UI -->|"Visible facts, accepted plan and optional local draft"| Plan
    API -->|"Validate under the open-turn lock"| Plan
    Worker -->|"Turn-start world, accepted orders, settings and seeded RNG"| Resolve
    API -->|"Write an instruction or read a player's plan"| Orders
    Worker -->|"Read all instructions for the closed turn"| Orders
    UI -->|"Observed planet income and building descriptions"| Rules
    API -->|"Project visibility, ship profiles and scores"| Rules
    Plan --> Rules
    Resolve --> Rules
```

| Owner                  | Responsibilities                                                                                                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend               | Own selection, the visible editor and its draft. Display the player view and draw planning effects with the same hex, ship, item and credit renderers. Format descriptions and provide a purpose-built interaction for each kind of player input. |
| Backend API            | Project the world through the player's visibility rules. Authenticate the participant, verify the requested game and turn, and validate and store commands atomically. Publish public turn state and private planning state independently.        |
| Backend turn processor | Acquire the closed turn, load authoritative facts and the generator state, call shared resolution, and commit the outcome and next generator state together. Own scheduling, persistence and recovery.                                            |
| Shared turn planning   | List capabilities and eligible choices for a partial selection. Evaluate a proposed order, check it against the player's reservations and produce previews for drafts and accepted orders. Callers supply the facts it needs.                     |
| Shared turn resolution | Evaluate accepted orders against turn-start facts. Determine claim winners, apply the corresponding effects, and compute automatic activity, observations, delivery scores and the turn outcome.                                                  |
| Shared game rules      | Own the typed orders and effects, building and ship definitions, recipes, eligibility rules and calculations. Implement domain operations used by planning and resolution, including movement and item transfers.                                 |

The shared package exposes a source directory for each boundary. [Domain](../../../../packages/shared/src/domain/) defines identities and settled world data. [Game rules](../../../../packages/shared/src/game-rules/) defines the order schema, evaluates orders and owns calculations such as travel, scoring and passive income. [Turn planning](../../../../packages/shared/src/turn-planning/) applies the rules to one player's accepted orders and draft. [Turn resolution](../../../../packages/shared/src/turn-resolution/) applies the rules to all accepted orders and settles the closed turn. Both modules depend on game rules, which depend on domain data.

Each application supplies the facts visible to its caller. For example, the planet view passes the observed owner and buildings to the [planet income rule](../../../../packages/shared/src/game-rules/planetIncome.ts). A remembered planet uses its last observation. An unknown planet displays “Unknown”. The turn resolver uses the same rule with the settled owner and buildings at turn start. The frontend imports backend API contracts as types. See [code sharing](../../../architecture/decisions/007-code-sharing.md), [frontend API contracts](../../../architecture/decisions/022-frontend-api-contract-types.md) and [turn processing](../../../architecture/decisions/011-turn-processing-in-worker-thread.md).

## Orders, reservations and effects

An order is data with a `type` discriminator. Each variant records the player's choices. For example, `movement` specifies a ship and a destination planet or star. Its origin, route, departure speed, duration and cost follow from the turn-start facts. A `load` specifies a ship and selected item IDs. One load uses one ship action and can be canceled as a unit.

The submitted command identifies the game and the turn the player saw. The API verifies membership, derives the player ID from the authenticated participant, verifies that specific turn is open, and assigns the accepted order ID. An accepted order carries its ID, game, turn, player and typed instruction. Persist those choices. A pending move's price and route are derived on demand. Once a ship departs, its active trip is settled world state and records what is needed to continue through arrival.

| Question                   | Shared result                                                               | Example                                                                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| What can I choose?         | Capabilities and action-specific eligible choices for the current selection | The refinery offers its recipe and selectable metal IDs. A new building can grant the same refining action.                                                  |
| What does this order need? | Resources and capacity it reserves in its owner's plan                      | A construction reserves credits, a command center action and one exact hex. A load reserves the ship action, slots and selected items in that player's plan. |
| What will it change?       | Typed domain effects, with a claim attached where applicable                | An item transfer describes the item, source, destination and resulting owner. A movement order describes the departure, charge and travel segment.           |

Define effect types around operations the game performs. Loading and unloading share the item transfer operation. Drawing a transfer in the warehouse and applying the transfer at resolution both consume its meaning. A building definition can declare passive income and granted actions. The frontend formats the amount, capacity or recipe from those definitions. TypeScript functions implement behavior such as travel, refining and scoring.

**Order independence.** During turn N, all orders use turn-start actors, balances, items, ownership and locations. Other accepted orders can reserve a required input and prevent a new order. They cannot change the effect or price of an existing order. Any compatible set produces the same result in any submission order. Canceling frees just that order's reservations. A planned shipyard occupies its hex in the UI and grants shipbuilding on N+1. Income, arrivals and produced items likewise become usable on N+1.

**Exact and conditional effects.** A preview shows exactly what the order does assuming it wins its claims. Competing colony ships have one contest per planet. Loading has one contest per public item, so losing item A still permits loading item B. An unopposed claim succeeds. Stable contest ordering and the saved seeded generator determine ties in the spike. The resolver decides who wins, then applies the same winning effect the planner previewed. An opponent submitting an order reveals no contest information to the player. A later tiebreaker belongs at the claim decision.

## Accepted order storage

Use one PostgreSQL table named `orders` for every accepted order type. Each row represents one complete instruction. Keep its common identity and scope in relational columns.

| Column                         | Contents                                                                                                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                           | Server-assigned order ID, used for cancellation and reconciliation.                                                                                      |
| `game_id`, `turn`, `player_id` | The game, target turn and issuing participant. Keep the turn and participant references scoped to the game.                                              |
| `payload` (JSONB)              | The discriminated union value, including `type` and all variant-specific choices. For example, `{"type":"load","shipId":"T-1","itemIds":["M-4","M-7"]}`. |

The API reads a player's plan by game, turn and player. The worker reads the closed turn by game and turn. An index on `(game_id, turn, player_id)` supports both reads. Both consumers decode the payload against the shared order union. Submitting a new order type uses the same storage operations. The open-turn transaction validates reservations across order types before inserting the row. Cancel by common identity and authenticated scope. The schema replaces the spike's per-type order tables and associated order-detail rows. Persistent mine settings have their own storage lifetime and are grouped separately in the private snapshot.

## State lifetime and transport

| Data                   | Owner and lifetime                                                                                                                                          | Delivery                                                                                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Game definitions       | Shared rules, fixed for play within a turn                                                                                                                  | Available on page load through the shared package.                                                                                                       |
| Player view            | Backend projection for one player, game and turn. Includes settled balance, ships, visible world and inventory. Immutable during planning.                  | Fetch when entering play and when the settled turn changes. Cache while browsing or submitting.                                                          |
| Private planning state | Accepted orders and saved settings for this participant. The payload identifies its game and turn and keeps `orders` and `settings` in separate properties. | Dedicated authenticated tRPC subscription over SSE. Supply the current snapshot on connection and reconnect. Publish after the player's change commits.  |
| Public turn state      | Turn number, status, deadline and player readiness                                                                                                          | Existing independent turn-state subscription. Readiness and other players' private mutations do not trigger reads or broadcasts of this player's orders. |
| Draft                  | At most one per tab, owned by the visible editor                                                                                                            | Local only. Replacing refinery A's editor with B's, closing it or navigating away discards A's choices and all their overlays.                           |

Clicks, hovers, selection, price quotes and filtering use data already in the tab. Submit, cancel and setting changes use HTTP mutations. The server reads authoritative facts and the latest accepted plan under the turn-row lock. This prevents concurrent tabs from spending the same credits or committing the same item twice. Mutation failures are reported to the editor. All tabs take their accepted orders from the private stream. The submitting tab reconciles its draft with acceptance so each reservation appears once, even if the stream arrives before the HTTP response. Match the game, player and turn before applying an update. On rollover or game completion, switch to the matching settled view and retire the previous plan. See [turn-row locking](../../../architecture/decisions/026-use-game-rows-as-concurrency-locks.md) and [SSE transport](../../../architecture/decisions/037-use-server-sent-events-over-http-2.md).

## Warehouse, ownership and visibility

A colony has one warehouse. Each resource item has a location and an owner, either a player or public. Keep the item's identity, producer, refining provenance and hauling history across ownership changes. The API decides which items a player can see. Within current vision the spike exposes warehouse contents and their histories. Shared planning uses ownership, station, capability and reservations to determine which visible items the player can use. This leaves room for future visibility rules.

| Operation          | Effect at resolution                                                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mine               | Extract into the planet's warehouse. The mine's persistent output setting assigns new items to the mine owner or makes them public. Save the setting during planning without consuming an action. Existing items keep their owner.    |
| Release            | The owner makes selected warehouse items public. They can be claimed from the following turn.                                                                                                                                         |
| Load               | Transfer awarded items to the ship. The player taking a public item becomes its owner. Player-owned items can be loaded by their owner.                                                                                               |
| Unload at a colony | Transfer cargo to that warehouse. A visitor delivers to the colony owner. At home, preserve the spike's choice to retain control or make the delivery public.                                                                         |
| Refine             | Consume distinct eligible metals owned by the player at the refinery. The recipe supplies the input count and output. The player's output choice assigns the alloy to the owner or makes it public. Preserve the component histories. |
| Unload at the Sun  | Use the same unload interaction and transfer operation. The Sun retains deliveries permanently and records delivery turn, delivering player, swarm progress and contribution points. Public visibility there grants no pickup.        |

If Bob unloads metal at Alice's colony, Bob sees the outgoing item and planned arrival. Alice sees her item when the turn resolves. If Bob wins a later pickup of a public item, the transfer changes both its location and its owner. Neither transfer changes the original producer.

## Planet view, credits and movement

Use the planet view and credits HUD from `main` at `3a34a649` as the UI baseline. Port the components and adapt them to the spike's visibility, routes, surface sites and exact credit amounts. The source references are [PlanetView](https://github.com/Guillaume-Docquier/text-based-browser-game-1/blob/3a34a649f7dcfa1bca8679c1b40ba68c7a2a4a64/packages/frontend/src/features/play/planets/PlanetView.tsx), [CreditBalance](https://github.com/Guillaume-Docquier/text-based-browser-game-1/blob/3a34a649f7dcfa1bca8679c1b40ba68c7a2a4a64/packages/frontend/src/features/play/components/CreditBalance.tsx) and its [partially committed story](https://github.com/Guillaume-Docquier/text-based-browser-game-1/blob/3a34a649f7dcfa1bca8679c1b40ba68c7a2a4a64/packages/frontend/src/features/play/components/CreditBalance.stories.tsx).

- **Planet view.** Keep the planet facts at left, stable hex surface in the center, selected area's description and controls at right, and hangar and warehouse below. Fill the hangar and warehouse with the spike's live data. Preserve the spike's durable planet navigation, all supported sites, building art and fog of war. Hover inspects a site and selection opens its controls. An occupied or reserved site cannot be chosen for a second construction.
- **Visual states.** Make settled state the primary view. Reuse the building, ship and item renderers for draft and submitted overlays. Each overlay must identify its status even when seen on its own. A draft shipyard can use an outline and a Draft label. Upon acceptance it shows as Planned. Color and pattern are presentation choices.
- **Credits.** Show available and turn-start balance with the meter from main. For example, with $100 at turn start and $34 committed, show $66 of $100. A $20 draft visibly marks its portion of the meter and its prospective deduction. After acceptance show $46 available, with no draft deduction. Canceling restores $66. Keep passive income available in a planet or economy detail view. The HUD shows spendable credits during planning.
- **Warehouse and refinery.** Display visible inventory plus the player's own planned uses, departures and arrivals. Highlight items the viewer can use. A refinery editor lists only eligible inputs and lets the player deselect their own draft choices. Metal arriving by unload can appear as incoming in the warehouse and becomes selectable on the next turn.
- **Movement.** Both ship-first and destination-first interactions evaluate the same draft locally. Draw the departure route and the end of this turn's segment for a new move while keeping the turn-start ship position clear. An underway ship shows remaining travel in its inspector. Any map forecast for an ongoing trip appears on deliberate inspection such as hover. Forecasts and passive income are secondary to the current situation and order overlays.

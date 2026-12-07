# Prototype 1 follow-up · Implementation tasks

Task 28 is active on `codex/prototype-one-experiment`. The [architecture](ARCHITECTURE.md) defines the target. The [first spike](../PROGRESS.md) records the playable baseline. The follow-up starts from `6850a651`.

| Task                                                                                       | Outcome                                                                           | Depends on      |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | --------------- |
| [27 · Define orders, effects and shared planning](27-orders-effects-and-planning.md)       | One implementation of action discovery, reservations and order evaluation         | Completed spike |
| [28 · Model warehouse ownership and logistics](28-warehouse-ownership.md)                  | Shared logistics operations and persisted per-item ownership                      | 27              |
| [29 · Separate the player view and private planning state](29-private-planning-state.md)   | Authoritative HTTP mutations and player-scoped plan synchronization               | 27, 28          |
| [30 · Resolve accepted instructions through shared effects](30-resolve-accepted-orders.md) | Preview and settlement use the same operations                                    | 27, 28, 29      |
| [31 · Port the planet view and credit HUD](31-planet-view-and-credits.md)                  | Main-branch UI with editor-owned drafts, building controls and exact reservations | 27, 29          |
| [32 · Draw departure and colonization previews](32-map-and-ship-previews.md)               | Map and ship views distinguish position, planned action and continuation          | 30, 31          |
| [33 · Connect the hangar, warehouse and refinery](33-logistics-interactions.md)            | One inventory with usable choices, visible commitments and private settings       | 28, 30, 31      |
| [34 · Verify the integrated spike](34-integrated-acceptance.md)                            | Evidence for gameplay parity, multi-tab behavior and rule changes                 | 30–33           |

## Implementation handoff

The orchestrator owns architecture decisions, task dependencies and acceptance. Delegate implementation to subagents. Give each an explicit scope, the task, its dependencies and the relevant architecture section. Choose the model and reasoning effort for the assignment. Coordinate shared files such as the play context and API contracts before assigning work concurrently. Use separate agents for diff review and hands-on verification as in the [first spike workflow](../START.md). The orchestrator resolves deviations and sends repairs to the owning agent.

Breaking changes to prototype APIs and storage are acceptable. When the schema needs a fresh baseline, use `pnpm db:nuke` in the isolated experiment worktree. That command regenerates migrations and resets the worktree database. Preserve the playable scenarios in the original tasks through the new entry points. Track the accepted commit and verification evidence for each increment during implementation.

## Run record

For each task, record its implementation commits, the reviewed and verified commits, and a short result or evidence link. Include any open finding, the orchestrator's decision and its reason. The orchestrator accepts a task after reviewing the evidence for its criteria, then starts the next task in order.

| Task | Status   | Implementation | Review     | Verification                             | Decision                  |
| ---- | -------- | -------------- | ---------- | ---------------------------------------- | ------------------------- |
| 27   | Accepted | `671da715`     | `671da715` | [Task 27 evidence](#27--shared-planning) | All five criteria cleared |
| 28   | Active   | —              | —          | Alternate-recipe UI recheck pending      | —                         |
| 29   | Pending  | —              | —          | —                                        | —                         |
| 30   | Pending  | —              | —          | —                                        | —                         |
| 31   | Pending  | —              | —          | —                                        | —                         |
| 32   | Pending  | —              | —          | —                                        | —                         |
| 33   | Pending  | —              | —          | —                                        | —                         |
| 34   | Pending  | —              | —          | —                                        | —                         |

### 27 · Shared planning

Accepted `671da715429f0d74e15a1ea04d431a52959ae9c7`. Independent verification passed 25 focused cases, including all 24 permutations of compatible orders. The loaded movement quote and settlement agreed on the exact 7.125-credit charge and the three-turn trip. A second building exposed an alternate three-input recipe, and historical alloy remained valid. The implementer reported 55 shared, 108 frontend and 11 backend tests passed, plus all three package typechecks.

### 28 · Warehouse ownership

`rules_impl` owns shared logistics rules, `warehouse_impl` owns persistence and API integration, `warehouse_ui` owns the controls, and `warehouse_review` owns independent review.

### Verification checkpoints

- **After 30.** Verify preview and settlement parity, seeded contention and replay, turn progression with zero orders, and atomic persistence on retry and restart. Exercise private plan synchronization and contention at the API and database boundaries. Record backend and shared coverage results, generated migration consistency, and the disposition of surviving or uncovered turn-resolution mutants.
- **After 34.** Verify all [integrated acceptance scenarios](34-integrated-acceptance.md). Run the local commands in [CI](../../../../.github/workflows/ci.yml) on the candidate commit, including both mutation suites, both generators, the production builds, component tests and Chromium. Compare Git status before and after running the generators. Record the tested commit, results, evidence and any hosted checks still pending.

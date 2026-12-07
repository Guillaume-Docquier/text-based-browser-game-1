# Prototype 1 follow-up · Implementation tasks

Task 34 is active on `codex/prototype-one-experiment`. The [architecture](ARCHITECTURE.md) defines the target. The [first spike](../PROGRESS.md) records the playable baseline. The follow-up starts from `6850a651`.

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

| Task | Status   | Implementation                                   | Review     | Verification                                        | Decision                                  |
| ---- | -------- | ------------------------------------------------ | ---------- | --------------------------------------------------- | ----------------------------------------- |
| 27   | Accepted | `671da715`                                       | `671da715` | [Task 27 evidence](#27--shared-planning)            | All five criteria cleared                 |
| 28   | Accepted | [Task 28 commits](#28--warehouse-ownership)      | `87dfd841` | [Task 28 evidence](#28--warehouse-ownership)        | All five criteria cleared                 |
| 29   | Accepted | [Task 29 commits](#29--private-planning-state)   | `d848ab1c` | [Task 29 evidence](#29--private-planning-state)     | All six criteria cleared                  |
| 30   | Accepted | [Task 30 commits](#30--turn-resolution)          | `7476b256` | [Checkpoint after task 30](#first-local-checkpoint) | Accepted after repairs                    |
| 31   | Accepted | [Task 31 commits](#31--planet-view-and-credits)  | `85c23383` | [Task 31 evidence](#31--planet-view-and-credits)    | Accepted after UI review                  |
| 32   | Accepted | [Task 32 commits](#32--map-and-ship-previews)    | `262ec6dc` | [Task 32 evidence](#32--map-and-ship-previews)      | Accepted after map and navigation repairs |
| 33   | Accepted | [Task 33 commits](#33--logistics-interactions)   | `9731ebcb` | [Task 33 evidence](#33--logistics-interactions)     | Accepted after UI review                  |
| 34   | Active   | [Task 34 progress](#34--integrated-verification) | Pending    | Independent scenarios and final checkpoint pending  | —                                         |

### 27 · Shared planning

Accepted `671da715429f0d74e15a1ea04d431a52959ae9c7`. Independent verification passed 25 focused cases, including all 24 permutations of compatible orders. The loaded movement quote and settlement agreed on the exact 7.125-credit charge and the three-turn trip. A second building exposed an alternate three-input recipe, and historical alloy remained valid. The implementer reported 55 shared, 108 frontend and 11 backend tests passed, plus all three package typechecks.

### 28 · Warehouse ownership

Accepted `87dfd841d05358757b6f8295eff2bb2fdb3b6590`. Implementation commits `458a5a1b`, `98a5fda3`, `b1a3280b`, `6e695152`, `d04cab3f` and `87dfd841` cover the controls, ownership persistence, recipe validation, shared rules and test titles.

Verification covered a partial public pickup between two players, delivery from a visiting ship to the colony owner, and two haul legs whose provenance survived refining. Ownership and history survived a full database, API and worker restart, and turn processing resumed. The recorded runs passed 34 shared tests, 29 API tests, five PostgreSQL concurrency tests and three Chromium tests, including the alternate recipe's input count. Requirement titles matched their tests.

### 29 · Private planning state

Accepted `d848ab1ca3bb8efb90960a532897ff3b2be42738`. Implementation commits `5ec9c81c`, `300c6130`, `40da2729`, `e1f4856c` and `d848ab1c` cover the API, frontend data access, storage and regression verification through the new planning path.

The 114 integration tests covered round trips for every order variant. Independent verification passed 14 PostgreSQL concurrency cases, 11 worker tests, an 11-case final rerun and three Chromium cases. In the live two-tab race, the losing submission and subsequent cancellation converged without a settled view refetch. The Clerk account switch canceled the previous account's delayed response.

### 30 · Turn resolution

Accepted `7476b256fe3441e4e5a8379ae0efb765fc516334`. Worker persistence and replay are in `00be6959`, and shared order resolution is in `b61c9d0f`. Commit `80bb9f55` added mutation coverage for identity, delivery and reservation boundaries. Commit `7476b256` fixed rollover so an inspected hex remains selected across turns.

- Derive the new ship ID from the eligible shipyard's identity and ordinal at turn start so that adding a compatible launch preserves the ID of the prior launch.
- Derive each building placement from its own accepted order so another compatible placement preserves its effect.
- For a known abandoned `PROCESSING` turn, use the established explicit reset and restart with a fresh worker. Commit settlement and the next generator state atomically, once.

Independent verification exercised 720 seeded permutations. PostgreSQL checks canceled in-progress saves, explicitly reset a known abandoned turn and restarted the worker. The repeated settlement and generator update persisted once.

### 31 · Planet view and credits

Accepted `85c23383a4a76e92d116686d980c8d617847acb0`. Implementation commits `14ad508b`, `6e438faf`, `2dd01ba1` and `85c23383` cover the credit HUD, planet inspection, construction and hangar previews.

Focused Chromium checks and a live two-tab walkthrough exercised the editor draft, submitted plan and settled state, including exact credit previews and cancellation. A submitted launch appeared as a read-only projected ship in both tabs. The recorded native runs passed 17 cases and seven final regression cases.

Desktop geometry matched main. At 390 px, populated hangar and warehouse regions stack because the main layout with empty placeholders overflowed when filled.

### 32 · Map and ship previews

Accepted source commit `8b1648954af2bbc5b6857f70f3954dd499bbe609` after review at `262ec6dc`, which added only the run record. Implementation commits `66c30309`, `d5ff447e`, `c61706ed` and `8b164895` cover route overlays, departure and claim previews, narrow-screen labels and destination-first navigation.

Browser verification exercised ship-first and destination-first planning. Both quoted a nine-turn trip at exactly 32.67507821094381 credits and showed the same first-turn endpoint that settlement produced. A same-system trip took one turn. Trying destinations caused no network reads. In the multiplayer claim, the losing colony ship stayed in place and the winning player could construct on the settled colony the following turn.

The final native run passed eight cases and captured 17 screenshots. The screenshots included full-scale maps and narrow editors with the 14 px label adjustment. Inspection of an underway ship showed its current position and remaining turns.

### 33 · Logistics interactions

Accepted source commit `bbfd21a5ed5e2be8a48466678b7f256bbc85d16c` after review at `9731ebcb`, which added only the run record. Commit `247bc01b` connects the editors to private drafts. Commit `bbfd21a5` presents the same private effects in the warehouse and cargo views.

Verification passed nine of nine native cases and seven of seven Chromium cases. The four-tab walkthrough in game 128 exercised a visitor unload to the colony owner, a partial public pickup and the private plan in cargo and warehouse views. The owner saw the delivery at settlement. The Sun showed the settled delivery and its item history.

### 34 · Integrated verification

`rule_experiment` and `verifier` own the independent scenarios, `integrated_review` owns the combined review, and `full_check_34` runs the final local checkpoint on the accepted source candidate. Rule changes for verification run in isolation, with original tuning restored afterward.

### Verification checkpoints

- **After 30.** Verify preview and settlement parity, seeded contention and replay, turn progression with zero orders, and atomic persistence on retry and restart. Exercise private plan synchronization and contention at the API and database boundaries. Record backend and shared coverage results, generated migration consistency, and the disposition of surviving or uncovered turn-resolution mutants.
- **After 34.** Verify all [integrated acceptance scenarios](34-integrated-acceptance.md). Run the local commands in [CI](../../../../.github/workflows/ci.yml) on the candidate commit, including both mutation suites, both generators, the production builds, component tests and Chromium. Compare Git status before and after running the generators. Record the tested commit, results, evidence and any hosted checks still pending.

The user chose to leave the npm advisory audit unverified at both checkpoints. Dependency metadata was not sent to the npm registry.

#### First local checkpoint

The checkpoint at `7476b256` passed 235 tooling tests, 111 frontend component tests, 49 Playwright cases, 185 backend tests including 24 PostgreSQL concurrency cases, and 114 shared tests. Typechecks, lint, format and builds passed. Generated migrations and six galaxy previews matched the checkout. Branch Gitleaks and local CodeQL checks were clean.

The turn-resolution mutation score was 91.18%, with 22 survivors and two unreachable mutants. The galaxy-creation score was 78.70%, with 49 survivors.

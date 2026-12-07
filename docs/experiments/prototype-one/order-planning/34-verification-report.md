# Task 34 · Integrated verification

The orchestrator accepted tasks 27–34 at implementation commit `bbfd21a5ed5e2be8a48466678b7f256bbc85d16c`. Independent review and the final local checks covered `eb5a2af5e2a244e846def1673427700b11272447`, which has the same implementation and adds run-record entries. This report records the [acceptance criteria](34-integrated-acceptance.md).

## Independent scenarios

- **Rule changes.** An isolated run changed the shared refining recipe from four metals to three and granted it to a mine as a second building with that capability. The existing picker and preview required three inputs. HTTP accepted three and returned 400 for two or four. Settlement retained all three selected source histories. Doubling the shared movement price changed the quote from 32.67507821094381 to 65.35015642188762 credits. Both draft entry points, the HTTP reservation, the HUD and the worker agreed. Settlement left 44.64984357811238 credits after 10 credits of income. The original tuning was restored.
- **Player view and transport.** Two tabs for one player and a third for an opponent made 33 settled view reads across 11 turns. Inspection and draft edits or discard sent zero requests. Submit, cancel and mine setting changes generated one private notification per write and delivered the update to both owner tabs. Readiness generated one public notification. The opponent received no private updates, and reconnect added no settled view reads.
- **Contention and persistence.** Two live tabs racing for one item received 200 and 409 and converged on one accepted plan. Cancellation cleared both tabs. Closing the turn first left 110 credits and zero mines. Submission first left 95 credits and one mine. Stale commands returned 409 in both cases. The single order store round-tripped all variants. Replay across 48 seeds and 15 order permutations per seed produced one colony ship winner per contest. PostgreSQL rollback and restart reproduced the per-item winners for partially overlapping pickups and persisted each award and the next generator state once.
- **Playable match.** The solo supply chain reached 12/12 on turn 15. The multiplayer handoff reached 24/24 on turn 20 with both players tied on 24 points. The overshoot case finished at 25/24 and included all finishing-turn deliveries. A separate match ended in a loss on turn 100. The walkthroughs covered passive income, construction, launch, loaded travel, flyby observations, claim, extraction, release, pickup, refining and delivery.
- **UI evidence.** Browser captures covered the main-derived planet layout and credit HUD across settled, draft, submitted and canceled states, the departure route and first-turn marker, underway inspection, and the warehouse and cargo sides of a transfer. At 390 px the populated inventory regions stacked, and text labels identified status independently of color.

## Final local checks

| Suite               |                                         Passed |
| ------------------- | ---------------------------------------------: |
| Tooling             |                                            235 |
| Backend             | 185, including 24 PostgreSQL concurrency cases |
| Shared              |                                            114 |
| Frontend components |                                            134 |
| Playwright          |                                             49 |

The finishing-turn refining awards case `PVR-0025` reached its 15-second limit on the first backend run. The full rerun passed with two workers and the original limit.

All typechecks, lint, formatting and builds passed. Regenerating the custom migrations and six map previews produced no diff. Local CodeQL reported no findings across 538 JavaScript and TypeScript files and six Actions files. Gitleaks found zero leaks in the branch range.

Turn-resolution mutation testing scored 91.18%. Galaxy-creation mutation testing scored 78.70%. The user chose to leave the npm advisory audit unverified at both checkpoints. Dependency metadata was not sent to the npm registry.

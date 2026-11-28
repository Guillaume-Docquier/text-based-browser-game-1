# Prototype 1 progress

[Epic and match rules](issues/00-prototype-one-epic-and-match-rules.md)

Check each increment after verifying its acceptance criteria. Record decisions, problems and verification evidence in the [run log](RUN-LOG.md).

- [x] [01/26 · Assign prototype home worlds](issues/01-assign-prototype-home-worlds.md) — `a0f6e159`, `637336de`. Reviewed and verified at `637336de`. Across 128 galaxies every player had one eligible home in a distinct system. Solo and multiplayer players found and reopened their homes. The run log records scale, sampling and mutation results.
- [x] [02/26 · Add Sol to the generated galaxy](issues/02-add-sol-to-the-generated-galaxy.md) — `4741395d`. Reviewer cleared and verifier passed all six criteria at that commit. Seeded replacement, orbit checks, Sun-centered homes and public addresses passed across 56 seeds. Two players could locate and inspect all nine named bodies in Chromium.
- [x] [03/26 · Generate planetary metal deposits](issues/03-generate-planetary-metal-deposits.md) — `bcbce642`, `14dc5d9f`, `3e3263d1`. Reviewed and verified at `3e3263d1`. Generation across 588,616 planets, two players' list and inspector comparisons, persisted values and a 30,000-planet legacy upgrade passed.
- [x] [03a · Open planets in a full planet view](issues/03a-open-planets-in-a-full-planet-view.md) — `cfda7067`, `b12f199a`. Reviewed and verified at `b12f199a`. Earth and an ordinary planet had the same durable view from either entry point. Fresh sessions, reload, return to the correct system and desktop and narrow layouts passed.
- [x] [04/26 · Persist buildings and display them on stable planet hexes](issues/04-persist-buildings-and-display-them-on-stable-planet-hexes.md) — `6a901725`. Reviewer and verifier cleared all six criteria on that commit. Persisted home command centers kept their identities after restart. Hex counts, fixed rings, occupied sites, distinct art, and solo and multiplayer inspection passed.
- [x] [05/26 · Give each player a credit balance](issues/05-give-each-player-a-credit-balance.md) — `7f059a08`, `6d1082a7`. Reviewed and verified at `6d1082a7`. Solo and multiplayer balances started at 100, stayed private across colonies and sessions, and followed an isolated tuning change. Populated upgrade and contention checks passed.
- [x] [06/26 · Produce income with trade centers](issues/06-produce-income-with-trade-centers.md) — `af7cc5fd`. Reviewed and verified on that commit. Real readiness and deadline turns paid once per eligible center. Restart, retry, multiple owners and centers, tunability, PostgreSQL upgrade and 16/16 mutation kills passed. Paid construction checks the income boundary in 07.
- [x] [07/26 · Construct buildings with a command center](issues/07-construct-buildings-with-a-command-center.md) — `da6072d5`. Both independent roles cleared that commit. Private preview, cancel and replan, settled and reserved balances, actual next-turn affordability, readiness races, observer privacy, persistence and exactly-once settlement passed. All 20 turn-resolution mutants were killed.
- [x] [08/26 · Give each player a starting transport](issues/08-give-each-player-a-starting-transport.md) — `427fc80f`. Reviewed and verified on that commit. All 136 participants across match sizes 1–16 had one empty transport at home. Template changes affected old and new ships without rewriting saved rows; two-player selection and restart passed.
- [x] [09/26 · Move a ship between bodies](issues/09-move-a-ship-between-bodies.md) — `d4cd6f47`. Reviewer and verifier cleared all seven criteria. Both menus, solo and concurrent ships, fractional affordability, actual segment timing, cancellation, privacy, restart and exactly-once charging passed. Scout and real cargo checks recur in 12a and 17.
- [x] [10/26 · Apply fog of war at current positions](issues/10-apply-fog-of-war-at-current-positions.md) — `d3f3184d`. Reviewer and verifier cleared the commit. Across 60,205 projections, public coordinates, current coverage, memory and unknowns matched the independent check. Two-player UI, account switch, restart and the Sun exception passed. Actual inventory visibility is revisited in 15–20.
- [x] [11/26 · Survey planets along a ship’s route](issues/11-survey-planets-along-a-ships-route.md) — `74976b50`. Reviewed and verified on the same commit. A natural sixth-leg flyby recorded a newly completed foreign trade center, with both endpoints out of range. Exact boundaries, atomic retry, memory across restart and no lingering ship sighting passed.
- [x] [12/26 · Build ships at shipyards](issues/12-build-ships-at-shipyards.md) — `ce4a0b68`. Reviewed and verified at this commit. Two yards and a command center could work together, cancellations released only their own reservations, and the worker charged and launched once. Saved full or reserved homes retained their existing sites and plans. All 62 resolver mutants were killed.
- [x] [12a · Add scout ships](issues/12a-add-scout-ships.md) — `b87857e2`. Reviewed and verified at this commit. A real 15-credit scout build, cancellation, two movement paths, longer flyby, same radius, template slowdown and restored speed passed. Ordinary loading and unloading repeat the comparison in 17 and 18.
- [x] [13/26 · Add colony ships](issues/13-add-colony-ships.md) — `eb5eb686`. Both roles cleared the commit. Build and movement cancellation, a zero-slot medium-speed ship, scan radius, populated upgrade, and arrival on a still-unowned world passed. Actual cargo controls repeat the rejection in 17.
- [x] [14/26 · Claim a planet](issues/14-claim-a-planet.md) — `8354e9c6`. Reviewed and verified on the same commit. Competing colonists, reversed submissions, atomic retry, single owner and center, loser's retained ship and N+1 construction passed. All four local criteria cleared.
- [x] [15/26 · Extract metal with mines](issues/15-extract-metal-with-mines.md) — `cd26064b`. Reviewer and verifier cleared the commit. Claim/build/extract on turns 5/6/7, finite deposits, item IDs, two piles, per-mine settings and actual visitor visibility passed. The last eight units across four mines split 3/3/2/0 by site order.
- [ ] [16/26 · Release stockpile items for pickup](issues/16-release-stockpile-items-for-pickup.md)
- [ ] [17/26 · Load selected items onto a ship](issues/17-load-selected-items-onto-a-ship.md)
- [ ] [18/26 · Unload selected items from a ship](issues/18-unload-selected-items-from-a-ship.md)
- [ ] [19/26 · Track hauling history](issues/19-track-hauling-history.md)
- [ ] [20/26 · Refine metal into alloy](issues/20-refine-metal-into-alloy.md)
- [ ] [21/26 · Track Dyson swarm progress](issues/21-track-dyson-swarm-progress.md)
- [ ] [22/26 · Award production contribution points](issues/22-award-production-contribution-points.md)
- [ ] [23/26 · Award transport contribution points](issues/23-award-transport-contribution-points.md)
- [ ] [24/26 · Award refining contribution points](issues/24-award-refining-contribution-points.md)
- [ ] [25/26 · End the match on completion or timeout](issues/25-end-the-match-on-completion-or-timeout.md)
- [ ] [26/26 · Rank players at match end](issues/26-rank-players-at-match-end.md)

## Active work

16 is active. The implementer owns owner-only item release, private reservations and settlement. The reviewer owns the diff and mutation dispositions. The verifier owns the player selection/cancellation walkthrough, two-player visibility and exact item preservation. Next, verify all four local criteria on the final commit.

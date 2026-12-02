# Prototype 1 experiment log

For each decision, ambiguity, finding, or problem, add an entry under the affected increment. Include the evidence, the action taken, the reason for it, and the observed result. Use local file links. Preserve failed attempts and record what allowed work to continue.

## Setup

The epic lists 28 increments. Steps 03a and 12a extend the original sequence of 26. The [checklist](PROGRESS.md) preserves the epic's order.

Turn resolution currently has an empty function body. Both empty-turn properties passed, and Stryker produced HTML and JSON reports with zero production mutants. A temporary arithmetic function and its test confirmed that the same configuration detected and killed both generated mutants. The probe was removed and the baseline reports were regenerated.

## 01 · Assign home worlds

The existing generator selects the nearest system to a random target. The local description changes its Gaussian noise. Keep that distinction. Sample the target radius uniformly from 10 to 13 LY and its offset uniformly from −5° to +5° about each equally spaced bearing, then select the nearest unused system with an eligible planet. An actual star may lie outside the target band. Keep the procedural scale and seeded assignment. The source provides the galaxy center for this increment. Sol supplies the center in 02.

The existing ownership rule assumes enough planets. Revise its precondition to enough distinct systems with eligible planets. Retain the empty-player, grid-cell, and galaxy-boundary rules. Area counts usable spaces, including the center. The assignment adds these observable rules beside createGalaxy.

- GC-PLNT-0003. When each supplied player can start in a separate system with a planet of area at least three, each player owns exactly one planet and all other planets are unowned.
- GC-SYS-0005. When a match starts with 1–16 players, each player’s home planet belongs to a different system from every other player’s home planet.
- GC-PLNT-0006. When a player receives a home planet, its area provides at least three usable spaces including the center.
- GC-SYS-0007. When home systems are assigned, each home occupies the nearest still-eligible system to its placement target, sampled at a uniform radius of 10–13 LY from the galaxy center and a uniform offset of −5° to +5° from its evenly spaced bearing.

Git status in the sandbox failed to access the linked worktree. A scoped elevated status read confirmed a clean experiment branch tracking its remote. Use scoped elevated shell operations for writes in this worktree.

Independent acceptance on the candidate exercised all 16 player counts with eight seeds. All 1,088 players received one planet of area 3–11 in a distinct system. Every other planet was unowned. Replaying the underlying random draws gave the expected uniform offsets and radii for every assignment. The chosen star was always the nearest unused eligible system, including 249 stars outside the target radius band. The eight empty-player galaxies matched the complete baseline galaxies byte for byte when serialized (587–634 stars and 2,954–3,204 planets).

In Chromium, the solo creator and both multiplayer participants each found one home through Galaxy and Planets. They followed its coordinates, read its area and owner, and reloaded the same planet profile. Each participant saw the other player's home as an opponent system. The existing Planets navigation test timed out looking for its previous seeded coordinate, 43:67:20. The independent check found the new multiplayer homes at 54:00:45 and 46:90:05. The implementer received both coordinates to update the fixture.

At final implementation commit `637336de`, the independent 128-game generation check passed again. GC-0008 matched the pre-change map digest across all eight seeds. Chromium passed all eight checks on `a0f6e159`, including the corrected Planets fixture. The only file changed in `637336de` was the scale test. In the browser, solo Alice reopened planet 686188 at 46:90:35 with four slots. In multiplayer, Alice reopened planet 654173 at 54:00:45 and Bob reopened planet 915398 at 46:90:05, each with three slots. The Planets table exposes aliases and coordinate links more clearly than the small markers at default map zoom. Forced reloads logged turn-state subscription errors during navigation. All profiles and ownership labels restored, and the browser runner exited 0.

## 02 · Sol and public coordinates

The existing coordinate formatter rounds orbital radii to whole AU. Venus and Earth would share an address. Preserve existing public addresses where possible and give the Solar System planets distinct addresses that can round-trip through body selection. Keep physical orbital radii independent of address formatting. Use circular orbits of 0.387, 0.723, 1.000, 1.524, 5.203, 9.537, 19.191 and 30.069 AU from Mercury through Neptune. These rounded mean distances suffice for the prototype. Draw the Sol replacement from generated systems within 5 LY inclusive. Home placement now measures from the Sun and excludes Sol so the delivery site remains neutral. Preserve the scale and the existing public coordinate rules. Outcome awaits implementation and independent verification.

## 05–09, 12–15, 17, 20–21 · Prototype tuning

The epic leaves prices, income, thrust, mass and target open. Use provisional shared tuning values so a solo player can fund an opening colony and a haul within the 100-turn limit. Give each player 100 starting credits and each operating trade center 10 credits per turn. Construction costs are 30 for a trade center, 40 for a shipyard, 15 for a mine and 25 for a refinery. A shipyard charges 25 for a transport, 15 for a scout and 35 for a colony ship. The home grants are free. Reserve a paid order’s full price during planning and charge it once on resolution. Cancellation releases the reservation.

Use a shared speed scale of 1 with thrust and empty mass of 64 and 4 for transports, 16 and 0.25 for scouts, and 64 and 4 for colony ships. Metal and alloy each have mass 1. Empty speeds are 4, 8 and 4 LY per turn. The first item reduces scout speed by about 55% and transport speed by about 11%. All four transport slots filled give about 2.83 LY per turn.

Set the swarm target to 12 times the actual player count at match start. A solo player can finish with two alloys, twelve metals, or a combination. Extra deliveries on the same turn count. Verify these values in the integrated supply chain and record any adjustments before accepting the run.

## 01 · Procedural scale coverage

The verifier found identical empty-player galaxies before and after home assignment for eight seeds. The implementation team identified topology mutations that would change public galaxy scale. Add GC-0008 with this wording: “With the default match settings, the returned procedural galaxy contains approximately 700 star systems and 3,000 planets.” Check representative default seeds through createGalaxy and use the existing seed 1234 snapshot as a regression anchor. Counts may vary between seeds. The observed 621 systems and 3,155 planets for that seed satisfy the local acceptance criterion.

## 02 · Assigned behavior

Revise GC-SYS-0007: When home systems are assigned, each home occupies the nearest still-eligible non-Sol system to its placement target, sampled at a uniform radius of 10–13 LY from the Sun and a uniform offset of −5° to +5° from its evenly spaced bearing.
GC-SYS-0009: When a prototype galaxy is generated, it contains exactly one Sol system, selected with seeded randomness from systems within 5 LY of the galaxy center and replacing the selected system at its original position.
GC-PLNT-0010: In order of increasing distance from the Sun, Sol contains Mercury (small metallic, 0.387 AU), Venus (small volcanic, 0.723 AU), Earth (small oceanic, 1.000 AU), Mars (small volcanic, 1.524 AU), Jupiter (large gas, 5.203 AU), Saturn (large gas, 9.537 AU), Uranus (medium icy, 19.191 AU) and Neptune (medium icy, 30.069 AU) on circular orbits.
GC-0011: When a galaxy is generated, every star and planet has a distinct public coordinate that identifies that body throughout the match.
Galaxy map: When a player opens the galaxy map, Sol is identifiable by name and the Sun appears orange with a small halo and a radius 1.5 times the ordinary star radius at the same zoom.
System map: When a player opens Sol, they can identify the Sun and all eight planets by their real names, distinct artwork and public coordinates.
Planet art: When a gas planet outside Sol is shown, it uses dedicated gas-biome artwork.

Use the next stable IDs for the map and art entry points. The epic requires unique public addresses for ordinary systems as well as Sol. Distinct art for the nine named bodies and a generic gas-biome image let the player distinguish a familiar body from any other gas planet.

## 01 · Implementation and acceptance evidence

Implementation commits `a0f6e159` and `637336de` apply the home rules and update the deterministic fixtures. The API snapshot changed only the two ownership fields for the old and new solo homes. Its 36 integration tests passed after regenerating the snapshot and again without update mode. The 37 galaxy tests and shared typecheck passed. Oxlint initially rejected two test names, two equality assertions, a generic exception assertion and a mutating reversal. The corrected tests passed lint and the commit hooks.

The first scale check used a per-galaxy lower limit of 525 stars. The unchanged generator gave 522 stars and 2,585 planets for seed 123. The reviewer observed 513–697 systems and 2,561–3,514 planets over 12,000 seeds. The corrected property checks the mean for seeds 123, 1234 and a fast-check seed against a 25% tolerance around 700 systems and 3,000 planets. The existing API snapshot continues to anchor seed 1234.

The first mutation run missed a target whose nearest system has no eligible planet, a collision with an assigned system, and removal of the player-ID sort. The revised placement property replays examples with seeds 5 and 49 and supplies players in reverse order. The final [public mutation report](../../../packages/shared/src/galaxy-creation/.stryker/reports/mutation.html) records 102 kills, three timeouts, 53 survivors and zero uncovered mutants or errors. All three timeouts changed loop progress or workload in spiral generation. The scale property also caught the mutant that enlarges the galaxy radius.

Six public survivors affect home assignment. A [focused mutation run](../../../packages/shared/src/galaxy-creation/.stryker/reports/home-eligibility.json) ran the public properties and the existing home-assignment tests together. It killed 39 of 42 home mutants, including changes to the capacity precondition and handling of preowned planets. Two surviving mutations remove assertions whose inputs are guaranteed by the capacity and eligibility checks. The third changes which of two equally near stars wins, and either satisfies the placement rule. The other 47 public survivors affect the existing names, IDs, attributes and coordinate formats (23), or topology and unused topology-generator arguments (24). Their detailed behavior remains covered to varying degrees by existing focused tests and snapshots. The increment retains their baseline output.
The reviewer cleared 637336de. The verifier repeated generation checks on that commit and covered the identical application code in Chromium. All four local acceptance criteria passed. Increment 01 is accepted.

## 03 · Planet deposits

Keep the existing biome, size and area ranges since the local description supplies new ranges only for metal. Use independent uniform integer rolls for positive production and deposit, then persist those values. Identify home systems from the completed home assignment. Every planet in all of those systems and in Sol starts at zero, regardless of its biome. All gas planets start at zero as well. For other unprotected planets, the chance depends only on biome. This keeps both attributes useful when choosing a colony and avoids a distance bonus. Follow the existing backend migration workflow. A player reopening a generated galaxy must see its saved values.

## 02 · Ice biome terminology

Use the existing Frozen biome for the local description’s “icy” Uranus and Neptune. It preserves the game’s terminology and both planets can carry their own art. On the system map, retain the Sun’s existing navigation action while exposing its name and public address. The verifier will check these details in the running UI.

## 02 · Independent acceptance

Across 56 seeds, each candidate Sol matched an independent replay of the random index into the original central systems. Its star kept the original position. The 56 matches used 41 public Sun addresses. The greatest observed distance from the galaxy center was 4.903 LY. All 205,309 body positions, addresses and IDs were distinct within their galaxies, and the largest error in the eight circular orbit radii was below 0.000001 AU. Solo and 16-player generation assigned 952 homes outside Sol. Every assignment matched the nearest eligible system to its reconstructed target around the Sun. Using the galaxy center would have changed 920 assignments.

At 1280 × 720, Alice and Bob each used the map to find Sol, select all eight planets, read their sizes, biomes and public addresses, and return through the Sun. Both reopened Earth at 54:18:01 after reload. Jupiter and Saturn displayed Gas. Outside Sol, planet 501396 at 44:88:40 displayed Gas and used its own violet-and-cyan gas artwork. Inspection confirmed nine distinct Solar System images and an orange Sun core of radius 0.75 against 0.5 for ordinary stars, with a translucent halo of radius 3. Two early probe failures came from measuring the halo as the core and reading opacity instead of fill-opacity. Separate measurements confirmed the rendered values.

Initial screenshots showed small, dim names. The implementation enlarged the persistent Sol label and solar body labels. Both users could then read the names at default zoom and click each inner planet without zooming. An existing Galaxy navigation test selected a star by ordinal position. After Sol generation, that selected a different star 0.031 LY from the Sun. The verifier identified the system that actually contains the two original test planets for the fixture correction.

The final generator matrix and all seven Chromium checks passed on commit 4741395d. The browser suite covered both player accounts and the existing Galaxy and Planets flows. Using a named ordinary star to measure the radius ratio kept the probe valid after Sol moved to the start of the render order. The named fixture system also restored the existing inspector regression. The run exited 0. Forced reloads logged turn-state subscription disconnects while both users could reopen Earth with its original identity and address.

## 02 · Independent review evidence

Across seeds 0 through 127, the public galaxy generator produced one neutral Sun per match in 61 different public grid cells. The Sun lay 0.661–4.974 LY from the galaxy center. All 471,800 star and planet addresses were unique within their own matches. The largest difference between a measured Solar System orbital radius and its specified radius was 0.000000000313 AU. The candidate migration adds the GAS enum value and preserves existing stored biome values and coordinate strings.

## 02 · Reload scenario

At default zoom the verifier could open Sol and select Mercury, Venus and Earth. Reloading Earth’s inline inspector returned to Galaxy, since the system-map selection is local state. Verify 02 persistence by reopening Sol and comparing body identities and coordinates. Increment 03a explicitly owns reopening the selected planet directly on reload from either entry point. This finding supplies its regression scenario.

## 02 · Final diff review

Seed 48 placed Sol and an ordinary star 0.197 LY apart. The first, enlarged Sol hit target covered the ordinary star. The corrected map chooses the nearest star center under the pointer, retains a separate clickable Sol label, and has a browser regression for both overlapping centers. Review of commit `4741395d` confirmed all seven assigned texts and exact matching test names, all ten distinct images, and compatible storage for existing galaxies. All 43 galaxy tests passed independently. The focused mutation report leaves four equivalent or permitted changes: three redundant invariant checks and the choice between equidistant eligible home systems.

## 03 · Assigned behavior

- GC-PLNT-0012. When a galaxy is generated, each planet retains its biome, size and area and has separate integer values for metal production and remaining metal deposit.
- GC-PLNT-0013. When a planet is in Sol or any player’s starting home system, its metal production and remaining metal deposit both start at zero.
- GC-PLNT-0014. When a planet outside those systems is gas, its metal production and remaining metal deposit both start at zero.
- GC-PLNT-0015. When a metallic planet outside those systems is generated, it has a 75% chance of a deposit. On a successful roll its remaining deposit is a uniform integer from 10 to 20 and its production is an independently sampled uniform integer from 2 to 4. Otherwise both values are zero.
- GC-PLNT-0016. When a planet of any other non-gas biome outside those systems is generated, it has a 25% chance of a deposit. On a successful roll its remaining deposit is a uniform integer from 5 to 15 and its production is an independently sampled uniform integer from 1 to 3. Otherwise both values are zero.
- Planet read API. When a player reads a saved planet, the API returns its stored metal production and remaining deposit and omits the former metal, fertility, fuel, energy and maximum population fields.
- Planet list and inspector. When a player opens the planet list or inspects a planet, they can distinguish metal production per mine per turn from the remaining deposit. The removed attributes have no columns, sort choices or inspector entries.

## 02 · Implementation and mutation evidence

Commit `4741395d` adds Sol, Sun-centered homes, a Gas biome and ten transparent sprites. The PostgreSQL migration adds the Gas enum value. Seed 1234 keeps all 621 public star positions and replaces the five planets at 54:18 with eight. The API snapshot comparison found no changes to the other 620 stars. Other planets retained their names, IDs, sizes, areas, positions and addresses. The fifth biome changes biome rolls and their dependent attributes. Home selection moved one owner's ID between two planets.

The first snapshot update stopped at an obsolete metallic-planet fixture. Comparing its persisted values confirmed the new Frozen roll. After correcting the sample, all 36 API integration tests passed both with and without snapshot update. The final shared suite passed 43 tests and the frontend passed 77 render and interaction tests. Both package typechecks and scoped lint passed. An earlier frontend typecheck included a temporary browser probe with incompatible DOM types. The verifier removed it after acceptance.

The [committed public mutation report](../../../packages/shared/src/galaxy-creation/.stryker/reports/02-sol.html) lists 195 mutants. It recorded 146 kills, six timeouts, 43 survivors and zero uncovered mutants or errors. All coordinate formatters and the public entry point had zero survivors. Eleven survivors affect Sol or home assignment. The [focused boundary run](../../../packages/shared/src/galaxy-creation/.stryker/reports/sol-boundaries.json) included exactly-at-five LY, no-candidate, fully occupied, preowned and neutral-Sol fixtures. Of 67 mutants it killed 60 and timed out three. Its four survivors remove three assertions whose inputs are guaranteed earlier, or select the other system in an exact distance tie. The other 32 public survivors affect ordinary name or ID generation, attribute selection and topology details outside the seven assigned rules. The integration snapshot and focused generators also exercise those paths. Both mutation commands exited 0.

## 02 · Acceptance

Accepted 4741395d. Independent verification passed all six local criteria and the assigned map, address and artwork requirements on the reviewed commit. The team fixed labels and overlapping hit targets before the final seven Chromium checks passed. The final mutation run had zero uncovered mutants. The implementation report documents the survivor dispositions.

## 03 · Comparing planets in existing games and lists

The current Planets list only contains owned planets. At startup, all its rows would therefore show zero production and deposit. Keep the current owned-planets default and give the player an All planets choice in the existing list, using the current navigation, sorting and pagination patterns. Add this list requirement: “When the player opens Planets, their owned planets are shown first. Choosing All planets lets them compare the available metal production and remaining deposit of owned and unowned planets in the same list.” This makes the local comparison task possible and will also respect player-specific visibility in 10.

Preserve saved games while removing the five legacy columns. During migration, use the saved starting ownership and Sol where present to protect those systems, and use the same biome probabilities and ranges for existing unprotected planets. A match created before Sol existed keeps its existing geography. Compute migrated metal values once and preserve them on later reads.

## 04 · Surface order and placement

Use the center as the first usable site. Start each new hex ring at its easternmost site and traverse clockwise in the player’s view. Add a partial outer ring in the same order. The planet’s area gives the total count including the center. This makes partial surfaces reproducible and keeps future build selections stable across reloads. Store a building’s occupied site with the building and enforce one building per site, plus a single command center per planet. The full planet view should give each selectable site a distinguishable accessible name and show the selected site and building together.

## 03 · Independent generator and migration review

Across seeds 0 through 63 and player counts 1 through 16, 3,229 planets in Sol or home systems and 38,855 other gas planets all had zero production and deposit. Of the eligible metallic planets, 29,378 of 39,164 had a deposit. The other eligible biomes had 29,151 deposits among 116,158 planets. All 33 possible deposit/production pairs occurred in each range. The generator had no distance input to the rolls. The migration selects protected systems by both match and star, draws presence once per planet and stores two separately sampled integers on success. The packaged backfill and its maintained SQL source matched byte for byte.

## 03 · Independent acceptance

In 192 games covering solo and 16-player starts across 96 seeds, the verifier checked 588,616 planets. All 8,137 planets in home systems, 1,536 Sol planets and 114,962 other gas planets had zero production and deposit. Among eligible planets, 74.83% of metallic planets and 24.89–24.95% of each other non-gas biome had deposits. Replaying the underlying random sequence reproduced each planet’s chance roll and separate uniform production and deposit draws across all distances. Every allowed production/deposit pair occurred in each eligible biome, including the endpoints.

The verifier upgraded a disposable PGlite database from the three previous migrations. It held 30,000 planets in two games with overlapping star IDs and different home systems. All retained attributes and owners were preserved, the obsolete physical columns disappeared, and both new columns were non-null integers. All 18,000 protected planets and 2,400 additional gas worlds stayed at zero. The 12,000 outside-home rows included every allowed production/deposit combination. Running the migrator again and reopening the database preserved all values.

Two players inspected both their own and their opponent’s home and a neighboring unclaimed planet in each system, plus Mercury in Sol. All showed zero production and deposit. In All planets they compared a metallic planet at 75:97:10 (4 per mine per turn, 10 remaining) with an oceanic planet at 55:14:15 (1 per turn, 15 remaining). With one mine and no further changes, the first would empty on turn three of production and the second on turn fifteen. Both inspectors agreed with the list before and after reload. A separate PostgreSQL read matched the two players’ complete 3,158-planet API values and confirmed removal of the old columns.

The implementation commit bcbce642 passed the 192-game generation matrix and the populated legacy migration again. The final revision 14dc5d9f changed only the cutoff test. A fresh 192-game run on that revision passed, and the tested browser code and migrations were identical. All seven Chromium checks passed in 42.8 seconds with exit 0. For each account the default list showed exactly the two owned planets, sorted by owner; All planets showed 3,158. Sorting remaining deposit ascending and descending placed 0 and 20 first, respectively. The two saved API responses and four reloads matched all 3,158 rows from PostgreSQL. The temporary test and migration database were removed.

## 03 · Default list membership

The verifier found that the existing default lists every player’s owned planets in the current sort order. Preserve that behavior. Revise PLST-0002 to: “When the player opens Planets, the default list contains the planets owned by any player. Choosing All planets lets them compare the available metal production and remaining deposit of owned and unowned planets in the same list.” The default controls membership. Existing sorting determines the order. Increment 10 must derive known ownership and values from the reader’s permitted observations.

## 07 · Order cutoff and reservations

Use the existing turn’s authoritative open/closed boundary. The deadline or the last ready player closes planning for everyone. While planning remains open, readiness is reversible and an owner can cancel their submitted order. A ready player’s cancellation must not require any other player’s response. Once planning closes, worker queue time grants no extra opportunity to submit or cancel. Validate turn number, time and open state under the project’s turn lock. The chosen reservation model keeps the settled balance intact during planning and shows the full cost reserved for the owner. Resolution charges once; cancellation releases the full reservation immediately.

## 03a · Assigned behavior

- When a player selects a planet on the system map or through the planet list, the same full planet view opens in the main play area for that game and planet.
- When a planet view opens, the player can identify the planet by name and coordinates and inspect its available ownership, biome, size, area, metal production and remaining deposit alongside space for its surface.
- When a player reloads a planet view or returns to its address, the same game and planet reopen.
- When a player chooses to return to the system from a planet view, the containing star system opens.

Use the existing game and planet identifiers in a durable route. Preserve current list scope, stable artwork and public address semantics. The player needs an explicit way back to the containing system after a direct visit. The next increment supplies the hex surface, so the current layout needs room for it without invented surface data.

## 03 · Final diff review

The final review covered both migration paths, source and stored planet fields, list filtering and numeric sorting, inspector values, and all eight requirement texts and their named tests. The 48 galaxy tests passed independently at `3e3263d1`. The cutoff fixtures now use the existing generator stub. Seeds 42 and 43 retain the home-placement edge cases after the change in draw order. The [public mutation report](../../../packages/shared/src/galaxy-creation/.stryker/reports/03-deposits.json) counted 179 killed, 49 surviving and two timed-out mutants, with none uncovered. Applying each of the six surviving static deposit configurations separately caused the tests to fail in a fresh process. The [focused home and Sol report](../../../packages/shared/src/galaxy-creation/.stryker/reports/03-home-boundaries.json) left three redundant assertions and a permitted equidistant choice. Review cleared the final commit.

## 03 · Implementation and mutation evidence

Commit `bcbce642` replaced the five legacy planet attributes in generation, storage, reads, sorting and inspection. Deposit generation follows home assignment so the whole starting system of every player is protected. Existing saves receive a one-time migration using their stored home systems and biomes. The default list retains planets owned by any player. Choosing All planets adds unowned candidates. The eight behavior texts have matching automated tests. On seed 1234 the saved match retained 621 star positions and contained 3,158 planets, including 975 with productive deposits.

Commit `14dc5d9f` replaced the inline chance stub with the existing generator fixture for exact 25% and 75% boundary cases. After the generated sequence changed, commit `3e3263d1` refreshed two home-assignment examples. The examples again exercise a nearest system whose planets are too small and a nearest system already assigned to a different player. The final galaxy suite passed 48 tests. Frontend tests passed 79 cases and the two backend integration suites passed 50. Shared, backend and frontend typechecks passed. The stored data, migration and browser comparisons are recorded under independent acceptance.

On `3e3263d1`, `pnpm --filter shared mutation:galaxy-creation` exited 0 after 99 seconds. Its [local report](../../../packages/shared/src/galaxy-creation/.stryker/reports/03-deposits.html) counted 230 mutants, with 179 killed, two timeouts, 49 survivors and zero uncovered mutants or errors. Six survivors replace the static deposit configuration or integer ranges with empty objects. In an isolated source copy the original distribution tests passed. Applying each replacement individually in a fresh process failed those tests in all six cases. The [substitution results](../../../packages/shared/src/galaxy-creation/.stryker/reports/03-static-mutants.json) record the replaced objects and exit codes.

Eleven public-suite survivors concern Sol or starting-home selection. The [focused run](../../../packages/shared/src/galaxy-creation/.stryker/reports/03-home-boundaries.json) added the corresponding generator fixtures and killed 63 of 67 mutants, with zero timeouts, errors or uncovered mutants. Three surviving changes remove assertions guaranteed by earlier checks and the fourth selects the other eligible system at exactly equal distance. The remaining 32 public-suite survivors concern ordinary topology, naming, identifiers and attribute selection. The seed-1234 saved-map snapshot and existing generator fixtures also exercise these paths.

## 03 · Acceptance

Accepted 3e3263d1. The reviewer cleared the final changes and the verifier repeated generation checks at that revision. The final corrections affected only tests. All six local criteria, existing-match migration and the default and All planets views passed. The implementation report records mutation outcomes and survivor dispositions. A typographic apostrophe in the checklist update caused a PowerShell parse error before any write. Correct quoting allowed the update to complete.

## 14 and 17 · Contested claims and pickups

Use the match’s persisted seeded randomness for a fair draw among the valid claimants for each planet or requesters for each item. Choose from a stable ordering independent of submission time. A canceled or otherwise ineligible request is absent from that draw. A single request wins without a contest. Preserve every uncontested item when resolving a partially contested load. This follows the existing deterministic resolution rule and allows a verifier to replay a contest without giving an earlier order priority.

## 04 · Assigned behavior

- When a match starts, each owned home planet has exactly one persisted command center on its center hex, and every unowned planet starts with an empty surface.
- When a planet surface is read in a fresh session or after server restart, each building retains its identity, type, planet and occupied hex.
- When a planet surface is displayed, its area gives its exact number of usable hexes, including the center. The other hexes fill concentric rings nearest first, beginning each ring in the east and continuing clockwise, including partial rings.
- When the player reloads or reopens a surface, when building records arrive in a different order, or when a building occupies an empty hex, all existing hexes retain their positions relative to the center.
- When buildings are stored on a planet, each hex holds at most one building and the planet holds at most one command center.
- When a player opens their home planet, they can distinguish the command center’s dedicated hex artwork from empty sites, inspect the surface and read the planet information in the same view.

The backend starts with the saved home ownership, creates the command centers in the match-start transaction and reads those saved buildings for the planet view. For already-started matches at this stage, the saved owned planets are their homes. Initialize a missing starting command center exactly once and preserve existing identities on further reads or restarts. Check the new API view beside the existing metal requirement. The verifier can use a controlled persisted fixture for building insertion and read order before the construction action arrives in 07.

## 03a · Independent acceptance

At 1280 × 720, selecting Earth on the Sol map and selecting planet 195575 on its ordinary system map each opened a dedicated game-scoped planet address in the main play area. Selecting their coordinates in All planets reopened the corresponding identical address. Earth showed Unclaimed, Oceanic, Small, area 4, production 0 and deposit 0 at 44:76:01. Planet 195575 showed Unclaimed, Metallic, Medium, area 6, production 4 and deposit 10 at 75:97:10. The old details sidebar and system map were absent. A 634 × 384 surface region sat beside the labeled facts. Alice and Bob also opened the same owned home from the default list and saw the same owner alias. Browser Back returned to the list.

Reloading directly after the map selection restored each planet. Separate fresh authenticated browser contexts at 390 × 844 opened the saved addresses and returned to the named containing systems. At phone width the artwork and facts stacked, all values were reachable by vertical scrolling, and the return control worked. Selecting the Sun still returned to Galaxy. An initial probe read the labels together with their values. Reading the definition elements independently corrected the probe and all four setup and player checks passed.

## 03a · Independent review

Both entry points now address the same game-scoped planet route. The full view reads its planet and containing system from the active player view, uses the existing Sol and biome art, displays all seven facts, and gives missing planet IDs a Galaxy exit. The old galaxy query address redirects to the canonical route. The reviewer matched all four requirement IDs and texts with their named tests and independently ran the frontend typecheck. The interactive story originally labeled an ordinary star with generic planet art as Sol. Commit `b12f199a` corrected that fixture to use Rigel. Final diff review found no open issues.

## 03a · Final browser evidence

The independent player flow and the maintained Galaxy and Planets flows passed all eight Chromium checks on implementation commit cfda7067, exit 0. The old planet query-string link redirected to the canonical address and showed the same owner. Final commit b12f199a changed only a Storybook fixture and its camera test. On that revision a separate browser probe opened a valid but absent planet ID, saw Planet unavailable, and used Return to Galaxy to reach the same game. All four setup and fallback checks passed, exit 0. Forced reloads logged turn-state subscription disconnects while the planets and their facts restored successfully.

## 03a · Implementation and verification

Commit `cfda7067` replaced the side panel with a full planet page reached from either the map or the list. Both link to the same game and planet identifiers. The containing system is also addressable, so the return link works directly after a fresh visit. Existing galaxy bookmarks with a planet query redirect to the canonical page. The full view reuses each planet’s map artwork and presents the owner, public coordinates, biome, size, area and separate metal values beside space for the surface.

The four PV requirements have matching automated cases. Seven tracked Chromium checks passed with exit 0, including the original Earth reload scenario, the same planet address via both entry points, browser Back to the list and returning to the correct system after viewing two different planets. The frontend production build, typecheck, lint and all 81 frontend render and interaction tests passed. A cold initial Storybook run reoptimized the router dependency and interrupted unrelated tests. Prebundling that dependency fixed the cold run. Review caught a fictional Sol fixture in the interactive story. Commit `b12f199a` uses the ordinary system name Rigel and its ordinary artwork; the 81 tests passed again. The [local Storybook review](http://127.0.0.1:60033/?path=/review/) includes the map and full planet profile.

Independent review and browser acceptance cleared `b12f199a`. The verifier checked authenticated desktop, narrow and fresh-context visits, Earth, a productive unowned planet, both players’ owner labels, legacy bookmarks and an unknown-planet exit.

## 03a · Acceptance

Accepted b12f199a. Both entry points opened the same saved game and planet, the full view exposed every required attribute, and the return control restored the correct system from fresh sessions. The reviewer cleared the final revision, including the test-only follow-up.

## 05 · Assigned behavior

- When a match starts, each participating player receives the configured starting balance of 100 credits, including the only player in a solo match.
- When a player enters or reloads the game, they can see their own saved global credit balance. Visiting another planet or colony shows the same balance for that player.

Create a balance per match participant and preserve it across sessions. Initialize existing participants missing a balance once, using the same starting grant. Keep the balance private to the owning participant in the player view. The epic makes scores and swarm progress public. It gives credits to the individual to spend, and future reservations could reveal a player’s plans if exposed to an opponent.

## 09 · Distance, trip preview and cost

Use the two bodies’ physical coordinates in LY to measure the straight-line trip. The displayed address identifies the body and its physical position supplies the distance. The settled and reserved cost is one credit per actual LY, including fractional LY within a system. Round for display only and give small nonzero distances and prices enough precision to distinguish them from zero. Both order entry points show the same destination, distance, departure speed, turn count and total cost. A destination must differ from the current body. Use the departure load for the whole trip and clamp the last segment to the actual distance remaining, so short trips arrive on the resolving turn and hauling later records only real distance.

## 04 · Independent database constraint tests

A second command center can violate both the occupied-site constraint and the one-command-center constraint. The existing isolated PostgreSQL test project can distinguish them. Exercise them independently in its disposable database, using a transaction or isolated test schema for the second building kind. Keep production building types limited to command centers during 04. Use the repository’s current database test infrastructure and verify the actual rejected constraint. Replace any temporary test-only kind with the trade center fixture once 06 supplies that production type.

## 04 · Independent surface and persistence review

Across every area from 1 to 218, all 23,871 usable sites had distinct axial positions within their surface. Each larger surface preserved the complete prefix of the next smaller surface. Every ring began in the east and followed adjacent sites clockwise under the SVG transform. The production view looks up buildings by planet and site, and the dedicated command center image is visually distinct from the numbered empty hexes. The schema scopes identity, parent references and both uniqueness rules to the game. The match-start transaction inserts centers after their planets, and the read transaction returns saved identities.

## 05 · Balance visibility and upgrade

- When a participant reads their player view, it returns that participant’s settled credit balance for the current game and keeps other participants’ credit balances private.
- When an existing match gains credit balances, each participant missing a balance receives the starting grant once. Reopening the match or restarting the backend preserves the stored amount.

## 04 · Final diff review

At `6a901725`, the reviewer matched all six requirement texts with their named tests and independently reran the ring property, match-start API test and fresh-session API read test. The PostgreSQL race tests distinguish the per-site uniqueness constraint from the per-planet command-center index. Their additional enum value exists only in a disposable test database. The shipped building enum contains the command center alone. Galaxy generation and turn resolution were unchanged in this increment. Final review found no open issues.

## 04 · Implementation and verification

Commit `6a901725` persists buildings with game-scoped UUID identity, type, planet and zero-based site. The match-start transaction writes one command center per home after saving the planets. The repeatable-read player view loads the saved rows in the same game. Migrations `0006` and `0007` create the table and initialize missing centers on owned planets in already-started games. The full planet page shows the selected site and its occupant alongside the planet facts, with dedicated command-center art and numbered empty sites. The stable ring traversal fills the east site first and proceeds clockwise.

The six assigned requirements each have a named regression. The shared domain project passed three tests, the two relevant backend router suites passed 52, and the frontend passed all 84 render and interaction tests. The PostgreSQL concurrency test passed both conflicting writes, checking SQLSTATE 23505 and the actual rejected constraint in each. The verifier’s browser run including the tracked home inspection and Galaxy cases passed nine checks. Shared, backend and frontend typechecks, scoped lint and the production frontend build passed. An intermediate frontend typecheck included the verifier’s temporary spec while it was being written. The complete package passed once the verifier removed the probe.

The [local Storybook review](http://127.0.0.1:62392/?path=/review/) shows the occupied, empty and full-page surfaces. The placement change is in match-start persistence and the saved view, with the galaxy generator and turn-resolution code unchanged. The former seed-1234 galaxy snapshot also passed without an update.

The final commit also passed the complete shared package suite (53 tests) and all backend integration suites (75 tests).

## 04 · Independent player and storage acceptance

Verified `6a901725415123635c8350152df574df3a93ad92`. All six criteria passed. The final Chromium run passed 13 checks, including authentication, the tracked Galaxy and Planets specs, and five independent player scenarios.

- Starting a solo and a two-player match created exactly one saved center per home. Fresh sessions and restarted backend processes returned the same three UUIDs, types, planet IDs and center sites as PostgreSQL. A populated pre-building database with two started games, 18 planets and a waiting lobby received four centers. Reapplying the migration and backfill, then reopening the database, preserved all four records.
- Both owners saw their center at site 0. All unowned worlds started without buildings. In the isolated database, the occupied-site and one-command-center rules rejected separate inserts under their respective constraint names. The same numbered site in another game remained independent.
- Chromium matched the displayed site count and east-first clockwise screen positions for every generated area from 2 through 11. A controlled area-one planet had only its usable center. An independent axial-coordinate calculation matched every surface from area 1 through 169, including eight complete rings or center-only layouts.
- Reloading and reopening preserved site offsets. Reversing building records preserved the component’s arrangement. Adding one saved building to Earth’s third hex changed only that occupant. The neighboring sites and Earth in the other match were unchanged. The two controlled database edits were restored after verification.
- The three home centers used the same identifiable building image. Empty sites used numbered outlines. The placed fixture used the same image off center.
- Both participants identified their own and the other home, selected the center with a pointer, and inspected an empty site with the keyboard. The selected-site text, planet facts and surface were visible together at desktop width. At 390 pixels the same controls worked and the facts were reachable below the surface.

## 04 · Acceptance

Accepted 6a901725. The verifier confirmed saved building identity through real backend restarts, both database uniqueness constraints, stable positions after reorder and new occupancy, and player access to the center and empty sites. The reviewer cleared this commit. The generator and turn resolver were unchanged, so their mutation suites did not apply.

## 05 · Credit storage and historical migration

The implementation team proposed storing the balance on the existing match-participant row. A lobby participant has no grant until the match starts. Use the runtime starting-credit setting for new grants and pin the historical migration to the 100-credit grant adopted for this version, so later tuning cannot change an old migration’s meaning. The owner’s player view exposes the settled balance. Fractional costs need a numeric representation that preserves short intra-system trips. Verify reservation conservation, affordability and idempotent settlement when the paid orders arrive in 07 and 09.

## 05 · Upgrade regression

Use the existing isolated PostgreSQL test project to replay the maintained backfill on active and waiting games with missing, zero and nonzero stored balances. A second replay must preserve balances already set and leave waiting participants ready for their normal start grant. The verifier independently owns the upgrade from a real pre-credit database and the subsequent reopen. The router’s regular entry points cannot create an already-started legacy participant missing the new field.

## 06 · Assigned behavior

- When a match starts, each home has one operating trade center on the first free surface hex alongside its command center.
- When a turn resolves, each trade center present at turn start earns 10 credits for its planet’s owner, added once to that player’s global credit balance.
- When the owner plans orders on turn N, only credits already available on turn N can fund them. Income earned when N resolves is available for orders on N+1.
- When a player inspects a trade center, its dedicated art and income per turn identify the building, and after resolution its owner can see the increased balance.

The first free home hex is immediately east of the command center. Preserve the saved center and initialize the home trade center once for matches that predate this increment. Keep scheduling and the commit transaction in the backend worker and compute deterministic income in shared turn resolution. A retry must not award the same turn’s income twice. Existing empty-state and RNG rules still apply where no building can earn income. Replace 04’s test-only second building kind with a real trade center. Actual funded-order checks will be repeated on the paid construction entry point in 07.

## 05 · Independent privacy and upgrade review

The single credit balance belongs to the player row for one game. Match start grants the configured amount inside the existing game transaction. The historical backfill updates only null balances in started games, preserving zero, nonzero amounts and unopened lobbies. The API reads the private value using both game and requester IDs. Opponents and game-detail player lists project public fields. The frontend creates a new query client when the authenticated user changes and obtains the displayed balance from that player’s game view.

## 05 · Implementation and verification

Commit `7f059a08` grants 100 credits to every participant in the match-start transaction. New starts read the grant from one shared setting. The balance is stored on the match-participant row, and the reader selects it by both the game and authenticated participant. Opponents retain their public identity and color. The labeled balance is part of the common game header so it is visible on maps, lists and every colony.

Migrations `0008` and `0009` add the field and initialize only missing balances in started matches. The PostgreSQL regression replayed the maintained SQL twice. A missing balance received 100, existing balances of zero, 17.25 and 28.5 retained their values, and a lobby participant first received funds when that match started. Reading two different matches for one account and two accounts in one match verified the storage boundaries.

All four assigned rows have named tests. The complete backend integration suite passed 76 tests. The isolated PostgreSQL regression, all 84 frontend render and interaction tests, three package typechecks, scoped lint and frontend build passed. The first authenticated browser regression timed out looking up the value by the accessible name of its definition role. The browser exposed its explicit Credits label, and the page object now uses that label.

## 05 · Scope of the PostgreSQL regression

The reviewer checked the backend testing guide. Its PostgreSQL project is reserved for synchronization between sessions. The earlier sequential replay alone cannot justify placing a test there. Exercise the real concurrent case in which a pending backfill waits on a participant row and a second session commits a settled balance before releasing it. The backfill must recheck the row and preserve that value, including zero. Use the existing contention helper. The verifier’s separate old-database upgrade covers sequential migration, replay and reopen.

## 05 · Independent player and storage acceptance

Verified `7f059a080acdc5fe709d7bd7fcecdfd10f5c0035`. All three criteria and all four assigned rules passed. The final Chromium run passed seven checks, including three authentication checks, three independent player scenarios and the maintained Credits flow. The maintained test initially missed the visible value. Its corrected label locator passed both the focused and final runs.

- The solo and two-player starts saved 100 credits for each participant. The game header displayed the labeled amount on entry, at home and on other planets. Old active and ended games granted 100 to all four participants. The waiting lobby retained two uninitialized participants until start. Repeating the backfill filled a missing balance once and preserved existing 0, 71.5 and 32 balances through a database reopen.
- Alice saw her saved 37.5 at both her home and her second colony. Bob saw his own 268.25 when visiting either of Alice’s worlds or his own. Reload, re-entry, fresh sessions and a restarted backend preserved both amounts. On desktop and at 390 pixels, the header displayed the current player’s funds. Each API response contained only the requester’s balance, with opponents limited to ID and color. Switching Alice to her solo match restored its independent 100. The controlled balances, ownership and building were restored after verification.
- In an isolated process, changing the shared starting value to 137 granted exactly 137 to both participants through the production match-start transaction. Existing matches kept 100, and a repeated start preserved a saved balance of 44. The check left source files and environment settings unchanged.

## 05 · Reusing the existing contention helper

The existing synchronization helper recognizes lowercase commands with quoted PostgreSQL table identifiers. The new, unpublished backfill used uppercase SQL and an unquoted table name. Use the helper’s supported SQL spelling in this experiment’s new migration and resync its packaged copy. Keep its values and predicates unchanged. This lets the test execute the actual maintained backfill without extending the project’s test infrastructure. Repeat the populated upgrade on the final migration bytes.

## 05 · Backfill contention correction

Commit `6d1082a7` exercises the migration while a separate PostgreSQL transaction changes a missing balance to 28.5. The existing contention helper observes the backfill waiting for that specific writer on the participant row. After commit, the backfill updated zero rows, the API returned 28.5 for its owner, and the other account and match preserved zero and 17.25. The maintained and packaged SQL use the same quoted table name and lowercase update keyword as the existing test helper. The permanent database test, scoped lint and backend typecheck passed. The corrected maintained Credits browser test passed and the independent authenticated browser matrix passed seven checks with exit 0.

## 05 · Final diff review

Reviewed `6d1082a7` and matched all four requirement texts to their named tests. The start and private player-view integration tests passed independently. The PostgreSQL regression also passed independently. It observed the backfill waiting on the settlement writer, committed 28.5 credits, and verified that the released backfill updated zero rows. Fresh reads preserved zero, 28.5 and 17.25 in their respective player and game records. The maintained and packaged SQL have identical SHA-256 digests. The contention helper required no changes.

## 06 · Empty turns

TR-0001 currently says an empty turn preserves its state. The first automatic income changes a turn even if the player submits zero orders. Revise TR-0001 to: “When a turn has no eligible automatic effects, trips in progress or submitted orders, resolving it preserves the supplied game state.” Retain TR-0002 for an empty turn. Income alone consumes no randomness. Add this requirement: “When trade-center income is the only effect of a turn, resolution preserves the random generator state.” This keeps empty-state and deterministic replay coverage while making automatic income explicit.

## 05 · Final migration and contention acceptance

Verified `6d1082a70c34041e0d65781facbecf1888389165`. The follow-up changed the spelling of the opening SQL statement in both migration copies and strengthened its PostgreSQL test. The seven Chromium results on `7f059a08` cover identical player-facing and match-start code. On the final bytes a newly populated pre-credit database again granted 100 to four active or ended participants, left the waiting lobby uninitialized and preserved settled balances across backfill replay and reopen. A competing update blocked the backfill until the writer committed 28.5. The backfill then updated zero rows and the player read 28.5. The isolated 137-credit tuning check also passed. All three acceptance criteria remain satisfied.

## 05 · Acceptance

Accepted 6d1082a7. Both roles cleared the final migration and its contention check. The verifier confirmed personal balances across two colonies, games and accounts, tuning to 137 in an isolated process, and preservation of settled balances. The final follow-up changed SQL spelling and the test, with identical runtime UI and start behavior.

## 07 · Assigned behavior

- When a planning turn is open, the owner of a planet at turn start can use its existing command center to select a constructible building and an empty surface hex. A command center cannot be selected for construction.
- When a player submits a valid construction order, only that player sees the building type, exact destination hex and credit cost as a plan, distinguishable from resolved buildings.
- When construction is planned, reserve the command center, the selected hex and the full price against the owner’s available turn-start balance. Other pending orders cannot commit those resources again.
- When a paid order would exceed a player’s available turn-start credits after other reservations, reject it without altering their existing plans.
- When a player cancels their construction order before resolution starts, clear only its preview and release its hex, command center and full price for immediate reuse that turn.
- When the turn resolves, construct each still-submitted building once at its chosen hex and charge its owner once. It first provides its capability on the next turn.
- When a player marks or unmarks readiness, follow the existing turn-closing rules. A canceled order has no effect, and an order cannot be changed once resolution has begun.

A trade center costs 30 credits. Each owner may have a pending build at each eligible command center. The owner can inspect available credits and the selected site before submitting. Submitting or canceling an order while planning is open leaves the owner’s readiness as selected. Readiness is its own reversible action. Serialize submit and cancel with turn closure using the existing turn-row lock. Check the race from both sides of closure and verify that another player’s view never includes the pending building, reserved balance, or chosen site. Keep private preview, validation and resolution rules shared where they express the same behavior.

## 06 · Eligibility comes from the turn-start snapshot

The reviewer asked whether each building needs a persisted construction-turn field. Income uses the saved buildings eligible at turn start. A trade center constructed during N is an output of resolving N and first appears in the input for N+1. Use the same input snapshot for income and later construction resolution, and commit their effects together. The experiment has no rule that exposes building age, so the income increment does not require construction-turn metadata. Validate this at the pure resolver now and at the construction entry point in 07.

## 12 · Existing homes with a fully occupied surface

A home with area three can use its last free hex to build a second trade center in 07, before the starting shipyard exists. An upgrade that overwrites that building would break permanent placement. For matches predating shipyards, add the starting yard on the first free site. If a home lacks a yard and has no free site, extend that legacy home’s area by exactly one, append the next stable outer site and place the yard there. Apply this once, preserve every occupied site and include this rare migration accommodation in the human-review summary. New matches use their generated area and start with the three buildings on separate normal sites. The integrated verifier should include a saved full three-hex home when shipyards arrive.

## 06 · Existing PostgreSQL enum during upgrade

The implementer and reviewer identified a migration ordering risk. The startup migrator can apply the new building-enum value and its backfill in one transaction, while PostgreSQL disallows using a value newly added to an existing enum before commit. Reproduce the populated 05→06 upgrade via the real startup migrator. If confirmed, use a transaction-safe local replacement of the building enum with its complete set of values and restore the affected indexes and constraints before the backfill. Preserve building IDs and public state, retain the existing startup migrator, and retest both fresh installation and the populated upgrade. Apply the same check when later building kinds arrive.

## 06 · Independent migration and worker review

The startup migrator runs outstanding files in one PostgreSQL transaction. The verifier reproduced error 55P04 in a populated 05 database when the first draft added a new enum value and used it before commit. The corrected transition creates a complete replacement enum, casts the saved building kinds and restores the command-center index in the same transaction. A fresh real PostgreSQL run passed both independent uniqueness races with actual trade and command centers. The maintained and packaged initialization SQL are byte-identical.

The worker reads buildings and planet ownership for the game it claimed. Shared resolution computes one income delta per owner from that snapshot, leaving the random generator alone. The worker applies game-and-owner-scoped credit increments after acquiring the turn completion guard, in the transaction that advances the turn. New homes receive two buildings on distinct sites. The trade center has a green glass dome and a low copper market hall. The command center has a blue tower and antenna.

## 08 · Assigned behavior

- When a match starts, each participant owns exactly one transport stationed at their home planet with no cargo and no order.
- When a ship’s base capabilities are read, its persisted ship type selects the shared in-memory template. A transport has thrust 64, empty mass 4 and four cargo slots.
- When a player selects a starting transport, the inspector identifies its owner and current home planet and shows its type, thrust, empty mass, four slots and empty cargo state.
- When a match predating ships is upgraded, create the missing starting transport once for each participant with a saved home. Later reads and restarts retain the same ship identity, owner and location.

Use a match-scoped string identity per ship. Save the type and instance state, including its owner and current location. The shared ship type template supplies the base statistics to both backend and player view. At this point the transport can be selected; movement arrives in 09.

## 06 · Final diff review

Reviewed `af7cc5fd`. All four assigned rows, revised TR-0001 and new TR-0004 have matching behavioral test names. The four shared properties passed on the final revision. They cover multiple centers and colonies under different owners, ignored unowned centers and command centers, reversed input order, replay and random-state preservation. The final mutation report killed all 16 mutants with no uncovered code reported.

Independent runs passed the match-start regression, all 11 worker integration tests and all three worker PostgreSQL concurrency tests. During a blocked settlement the player read 100 on turn 1. After commit the player read 110 on turn 2. The integration tests also covered a failed attempt, retry and two successive turns. The separate verifier confirmed a populated PostgreSQL upgrade with both migrations applied in one invocation, stable command-center IDs and four added trade centers. The startup migration finding is resolved. Paid-order enforcement will be checked at its first working entry point in 07.

## 06 · Implementation and mutation evidence

Commit `af7cc5fd42e84c076ae35dcd8788cc92e6627a18` starts each home with a trade center on site 1. The surface inspector identifies its dedicated copper and teal sprite and displays the shared rate of 10 credits per turn. The worker computes per-owner income from the buildings and owners in its input snapshot. Its guarded completion transaction adds those deltas, resets readiness and opens the next turn. A blocked save leaves turn 1 at 100 until commit, then turn 2 shows 110. A failed save and retry also settle only once.

The migration preserves building IDs, surface sites and both placement constraints. A populated upgrade exposed PostgreSQL 55P04 when an enum member was added and used in the same migration transaction. The historical transition now replaces the enum before the packaged backfill. Both fresh startup and the populated upgrade passed on PostgreSQL.

All tests passed in the shared suite (55), backend integration suite (77), PostgreSQL concurrency suite (16) and frontend component suite (84). All three package typechecks, scoped type-aware lint and the frontend build passed. The committed turn-resolution mutation run killed all 16 mutants with zero survivors, uncovered mutants, timeouts or errors. [06 mutation report](../../../packages/shared/src/turn-resolution/.stryker/reports/06-trade-centers.json). The private player-view test covers settled funds across turns N, N+1 and N+2. Increment 07 will exercise actual paid-order acceptance and rejection with that settled balance.

## 06 · Independent player, worker and migration acceptance

Verified `af7cc5fd42e84c076ae35dcd8788cc92e6627a18`. All three acceptance criteria and all four assigned rules passed through the available planning and settlement views. The real paid-order scenario follows with construction in 07.

- In fresh solo and two-player matches every home had one command center at site 0 and one trade center directly east at site 1. Each player could select the copper-and-green trade-center sprite, distinguish it from the command center and read “10 credits per turn.” The game header showed 100 in planning, still showed 100 while waiting for the other player, then updated to 110 when both were ready. Reloading and restarting the backend preserved the building IDs and balances. Resolving the next turn produced 120. The committed Chromium runs passed 9/9 and 5/5 checks, including authentication and the maintained planet scenarios.
- Through the deadline worker, a second colony acquired after the input snapshot first earned on the next turn. The players received 110/110 and then 130/120. An isolated rate of 23 produced 123/123 and then 169/146. A failed settlement transaction left both balances at 100. Retrying produced one successor and 110 each. Replaying the completed save and polling the worker again awarded nothing further.
- Across 256 input combinations for 1–16 players, the 64 empty-effect cases preserved the supplied state, and all cases preserved both random-generator fields. Reordering buildings and planets gave the same per-owner income. A worker game without trade centers kept both balances at 100 for two turns.
- The first combined legacy upgrade failed with PostgreSQL error `55P04` because it used a newly added enum value within the same transaction. The corrected migration passed both clean bootstrap and a populated 05 upgrade through the production node-postgres migrator on PostgreSQL 18.4. Four prior command-center IDs survived, four trade centers were added at site 1, balances were preserved and the backfill was idempotent. Database checks confirmed both uniqueness constraints and allowed multiple trade centers on distinct sites.

## 06 · Acceptance

Accepted af7cc5fd. Independent verification covered every local criterion, including turn-start timing, additional centers, fresh startup, real populated PostgreSQL upgrade and owner-visible income. The actual purchase using prior-turn income will be checked at its first available entry point in 07.

## 07 · Resolved buildings and private plans

The existing player view returns the resolved buildings visible at this stage of the prototype. Reuse that same projection for buildings completed by construction. While the turn is open, only the owner can see their proposed building, selected hex and reservation, even on a planet whose resolved surface another participant can inspect. Increment 10 applies current/remembered/unknown vision to the resolved-building projection. Its verification must repeat the 07 observer case in and out of scan range.

## 07 · Concurrent affordability

Two command centers on separate owned planets can each request a 30-credit build. With 50 credits at turn start, one request must succeed and one must be rejected after the shared turn-row lock orders them. A same-owner request cannot consume another 30 from the already reserved funds. The existing PostgreSQL concurrency project can create the two-colony fixture and observe the blocked transaction. The verifier separately exercises income becoming spendable at the next turn through the real order API.

## 09 · Assigned behavior

- When a ship is stationed at a body at turn start, its owner can plan a direct move to any different star or planet, in the same or another system, from either the ship’s Move control and destination coordinates or the destination’s Move here control and ship list.
- When a trip is previewed, the owner can distinguish the ship’s current location from its planned destination and see the same travel distance, departure speed, travel time and full credit cost from either entry point.
- When a ship departs, its speed in LY per turn is the shared scale times the square root of thrust divided by total departure mass. Total departure mass is empty ship mass plus the mass of every cargo item aboard.
- When a trip is planned, its duration in turns is the ceiling of direct distance in LY divided by departure speed in LY per turn, and its price is one credit per actual LY. Preview and resolution use the same distance and departure load.
- When a player submits a move, reserve its full price from available turn-start credits and reserve only that ship’s action. Other ships can receive independent orders.
- When the owner cancels a pending move during open planning, remove its route preview and release the full price and the ship’s action immediately. The ship stays at its origin and can be ordered again in that turn.
- When a turn resolves a submitted move, charge the full price once and travel the first segment during that turn. Each subsequent turn travels up to the departure speed on the same direct route and stops at the destination on the final segment.
- When a ship is underway, its owner can inspect its current position, destination and progress. Its trip cannot be changed or recalled. A ship arriving at the end of N can first act at its destination on N+1 and stays there until ordered.

A 1 LY trip at 1 LY per turn arrives during the departure turn. A 4 LY trip at 2 LY per turn takes two turns, while 4.1 LY takes three. Use string IDs for stations and ships and show a distinguishable ship label when several share the same type or station. Test template and loaded-mass arithmetic against the pre-agreed values now; exercise the real scout and loading controls when 12a and 17 introduce them.

## 10 · Public identity and hidden planet facts

Keep body names, public addresses and physical locations available for navigation. For an unobserved ordinary planet, maps and lists use a neutral marker and show its protected facts as unknown. Derive owned-list membership, sorting, marker styling and all inspectable fields only from current or remembered information available to the viewer. Last-observed values must be identifiable as observations. A named Solar System body’s fixed identifying art can follow its public identity, but private fields such as current ownership, buildings and deposit must use the same observation rules as elsewhere. The Sun’s public exception applies to the Sun, its stationed ships and their visible cargo, and its stockpile. It does not give blanket live coverage of Sol’s planets. Private plans remain visible only to the submitting player even at the Sun.

## 07 · Independent planning and cutoff review

Reviewed the API, worker, private view and planet controls. Submit and cancel take the same turn-row lock as readiness. Each operation now checks the deadline after the lock is granted, so waiting past expiry cannot extend the planning window. Repository writes require the branded open-turn context. The verifier observed all four orderings of submit or cancel against last-player readiness in PostgreSQL, plus submit and cancel waiting past the deadline.

Pending orders are scoped to game, turn and requester. The shared readiness stream carries only turn status and readiness, and plan changes do not trigger its public notification. Each order stores its own quoted price. The worker calculates income from the original buildings, constructs the saved orders and commits the charge, new buildings, removal of pending orders and next turn in one transaction.

The frontend and API now share ownership and site-eligibility checks. The owner’s protected player view is explicitly refetched after mutation. The planet surface keeps its selected hex when the turn advances, while the construction form resets for the new turn.

## 07 · Final diff review

Reviewed `da6072d5` against all seven assigned rows and their exact named tests. Independent runs passed four construction router tests, three real PostgreSQL construction tests, eleven worker integration tests and five turn-resolution properties. The PostgreSQL tests demonstrated both submissions competing for one budget and two requests queued across the deadline. The original test matcher was unavailable in that project. The corrected tests check the actual API error and final state.

The retry test starts with a submitted build. After a failed save it retains the private order and original balance. A retry completes one building and charges once. The property test uses valid site ranges, existing command centers, varying saved prices and player identities. It replays the turn and checks that new trade centers earn only from the following turn. Stryker killed all 20 turn-resolution mutants with no survivors or uncovered mutants.

## 07 · Implementation and mutation evidence

Commit `da6072d59530c76861cedbd5b22ec0ed0c112544` adds one private construction reservation per command center. The owner selects a trade center and an empty numbered hex, sees the quoted 30 credits and remaining funds, and can cancel or replan while the turn is open. A dashed, translucent tile marks the saved plan. On completion, that same selected site displays the solid building and its income. Submitting and canceling leave readiness unchanged. Opponents’ player views, common turn state and resolved surfaces receive no pending order or reservation.

Submission, cancellation and readiness share a turn-row lock. The server checks the deadline after acquiring it. The stored price survives reload and determines both the reserved cost and the final charge. PostgreSQL tests held a submit or cancel past the deadline and serialized two real 30-credit orders against 50 credits on different colonies. Exactly one succeeded. After cancellation and a resolved 10-credit income, the next turn’s 60 funded both orders. Canceling one left the other reservation intact. Guarded settlement writes each building, nets its stored cost against income from the input snapshot, clears the orders and advances the turn together. A failed save and retry produced one building and one charge.

The shared suite passed 56 tests, backend integration 81, PostgreSQL concurrency 19, and frontend component and Storybook suites 85. All three package typechecks, type-aware lint and the frontend build passed. The independent browser run also passed the tracked construction scenario, including 100 settled credits at preview, 80 after purchase and 100 after the new trade center’s first income. The official committed turn-resolution run killed all 20 mutants, with zero survivors, uncovered mutants, timeouts or errors. [07 mutation report](../../../packages/shared/src/turn-resolution/.stryker/reports/07-construction.json).

## 07 · Independent player, reservation and cutoff acceptance

Verified `da6072d59530c76861cedbd5b22ec0ed0c112544`. All four local acceptance criteria and all seven assigned requirements passed. Fresh-session Chromium checks passed 9/9 and 5/5, including the maintained construction flow.

- On her own planet Alice opened command-center construction, chose a trade center and previewed the exact empty hex at 30 credits. The submitted site showed a dashed, subdued sprite and the text “Planned trade center.” Her header stayed at 100 while the panel showed 70 available. The plan survived reload and a backend restart. Bob saw the resolved empty hex, and his full player-view response remained identical before and after her submission.
- While Bob was unready, Alice marked herself ready, canceled the plan and still remained ready. Her available funds returned to 100. She could unready, reuse the command center and choose a different hex. After settlement both accounts saw the building on the permanent selected hex. The canceled hex remained empty. Alice’s balance was 80 after construction and 100 after the following turn, when both trade centers earned income.
- Three commands on separate colonies reserved 90 of 100. A fourth was rejected without altering the submitted plans. Occupied and invalid sites, opponent commands or cancellations and constructing a command center were rejected. A concurrent second colony could not reserve already committed funds. The 20-credit player could first submit the 30-credit build after opening income settled on the next turn. Their other colony then showed zero available. A failed settlement rolled back both construction and payment. The retried worker created one building, charged once and preserved its ID.
- On PostgreSQL, both submit and cancel succeeded when they held the turn lock before final readiness. Both were rejected when final readiness held it first. A submission and a cancellation separately queued before the deadline and resumed at expiry. Both were rejected, even before the worker ran, and final buildings and balances matched the accepted plans.

## 07 · Acceptance

Accepted da6072d5. The verifier confirmed all four criteria including the real 06-to-07 affordability boundary: 20 credits could not pay for construction before income, and 30 could on the next turn. A 100-credit player saw 70 available after reserving the build; balances were 80 then 100 after settlement and next-turn income. Rechecks covered both orders of concurrent closure, cancellation and retries.

## 08 · Ship identity and visibility

Use permanent match-scoped string IDs for individual ships. A short type label and stable identifier, such as Transport T-01, distinguish same-type ships at the same location. Preserve that identifier across reloads, trips, and later cargo transfers. At this increment return resolved stationed ships through the same current-world projection as resolved buildings. Increment 10 will restrict foreign ships and their contents to current vision; it must also check that previously visible ships leave no memory. Pending actions remain private from their introduction.

## 10 · Assigned behavior

- When a participant views a match, every star and planet remains identifiable by its public name, coordinates and location, regardless of scan coverage.
- When a body or ship is at most 3 LY from an owned planet or at most 1.5 LY from the current position of an owned ship, it is in that player’s current vision. Use the union of all the player’s sources, and keep every ship’s scan radius independent of its type and cargo.
- When a planet is in current vision, the player sees its resolved ownership, biome, size, area, metal production, remaining deposit and buildings. Store those observations for that player.
- When a planet leaves current vision, show that player’s last recorded planet facts and buildings as previously observed. Before any observation those facts are unknown. When current coverage returns, refresh them to the resolved state.
- When a foreign ship is outside current vision, omit that ship and its cargo from the player’s current data and all player-facing views. Previously seeing it creates no remembered ship or cargo record.
- When the Sun or a ship stationed at the Sun is viewed, its current resolved state is public. The Sun’s stockpile becomes public when stockpiles are introduced.
- When a player opens a map, list, planet, ship or inspector, its visible information, list membership and sort values follow the same player-specific observation rules as the data returned by the API. An opponent’s private orders remain hidden.

Store memory per game and observing participant. On match start, observe the initial state in range. On each resolved turn, refresh the final state currently in vision. Keep the last saved observation when coverage drops. A player can distinguish current facts, remembered facts and facts they have never observed. Later 11 adds the traveled-segment observation, while 15–20 extend these visibility rules to actual items, piles and histories.

## 08 · Home identity on upgrade

All supported pre-ship matches have one owned planet per participant and no claim action. That planet is the source of the starting station. Synthetic multi-colony fixtures can contain several owned planets and lack a stored original-home marker. For those fixtures only, choose a stable owned planet by ID when no starting ship exists. Never replace a saved starting ship or move it back home on a migration replay. Treat historic home identification for imported multi-colony data as a limitation of those fixtures.

## 09 · Finding a ship between bodies

The 08 selection entry point is the ship’s station. That station ceases to contain the ship after a multi-turn departure. Give the owner an accessible way to find the same ship throughout its trip, including after reloading or visiting another body. A player must be able to identify the current position separately from a planned destination or an underway destination, see remaining travel, and tell when the ship is stationed again. Use the existing short ship identifier and body names and addresses in both movement controls.

## 08 · Independent storage and grant review

The ship row stores the game, permanent text ID, ship type, owner and stationed planet. Its primary key and both foreign keys include the game. The backend reads the shared transport template for thrust, empty mass and capacity. Starting a match also inserts the ships in the existing match-start transaction. Empty cargo and the absence of an order are explicit in the player view.

The maintained and packaged backfill SQL matched byte for byte. The named solo and 16-player startup test and the template-read test passed independently. The real PostgreSQL regression observed the backfill waiting for a competing insert, retained that ship at its new station, filled the other participant’s missing ship and inserted zero ships on replay. It also preserved the fleet in another match.

## 08 · Final diff review

Reviewed `427fc80f` and matched all four assigned rules to named tests. The inspector displays the complete ship identifier, the owning player, the selected ship’s planet name and coordinates, and its transport statistics. The interactive story selects each of two transports sharing a station using complete labels that have a common prefix. The change is confined to match setup, ship storage and reads, and inspection. Galaxy generation and turn resolution have no changes requiring a new mutation run.

## 08 · Implementation and validation

Commit `427fc80f8805c91137f2ca2c7c7d9623175433b7` gives each participant one transport inside the existing match-start transaction. The ship table stores the game, string identifier, type, owner and current planet. The player-view read looks up thrust 64, empty mass 4 and cargo size 4 in the shared type template. The current cargo and order are empty. The inspector uses the complete ship identifier and shows the selected owner and station even when several transports share a planet.

The additive migration and backfill preserve saved instances. A PostgreSQL contention test held an uncommitted ship at a different station while the backfill waited, then confirmed that it kept that ship and granted the missing participant’s transport once. Replay inserted zero rows, and a second match with the same player retained its fleet.

All 83 backend integration, 20 PostgreSQL concurrency, 86 frontend component and story, and 56 shared tests passed, along with the package typechecks, scoped lint and frontend build. The named solo and sixteen-participant start, shared-template read, and contested migration tests passed again on the committed revision. This increment changes neither the galaxy generator nor turn resolution.

## 08 · Independent player, template and upgrade acceptance

Verified `427fc80f8805c91137f2ca2c7c7d9623175433b7`. All four acceptance criteria passed. Both Chromium runs passed 6/6, including the maintained ship inspector check.

- Across fresh matches of sizes 1 through 16, all 136 participants had exactly one transport at their own home. Each started with empty cargo and no order.
- The shared transport template supplied thrust 64, empty mass 4 and four cargo slots. The PostgreSQL instance held the match, ship ID, owner, station and type. An isolated template change to 91/7/6 appeared on old and new ships through the API. All sixteen previously inspected database rows retained the same contents and row versions.
- Alice and Bob each selected both ships from their home planet pages. The inspectors distinguished Transport T-01 at planet 716593 (45:78:15) from T-02 at planet 965452 (43:75:15) and showed the correct owner, type, thrust, empty mass, capacity and empty cargo. Both players could switch between the ship IDs when a fixture put both on one planet. Unowned Earth had no ship control. The inspector was usable at 390px width. After reload and a backend restart, reselecting each ID restored its original details.
- PostgreSQL 18.4 upgraded a populated pre-ship database for active and ended matches. Waiting lobbies and a participant without a home received no ship. A synthetic two-colony owner received one ship at the first planet ID. Repeated startup and backfill preserved IDs, existing balances, buildings and an already moved ship. A partially populated match recovered its missing transport, and a fresh database booted successfully.

## 08 · Acceptance

Accepted 427fc80f. All four local criteria passed on the reviewed commit. Only the ship type was saved among the template properties. The verifier confirmed stable IDs, location, separate game ownership, current template values and distinguishable co-located ships through restart.

## 09 · Movement entry points and authority

The implementation team proposed a shared Ships view for both Move and Move here. The view keeps each ship accessible in transit. Use the public coordinate to identify a body uniquely; a typed body identity in the request lets the server recompute the price and route from authoritative positions. An exact full address can resolve to only one body. Keep the ship’s persisted station or active journey consistent and settle the quoted departure speed and cost across reloads. Verify cross-type credit reservations under the existing turn lock.

## 10 · Existing games and player changes

Earlier versions have no per-player observation history. When adding vision to a populated match, seed observations from that participant’s current coverage only. Preserve previously recorded observations on later startups. Do not infer a historical observation merely because a planet exists or used to appear in a global list. The player view and client cache must stay scoped to the active participant and match, including after switching accounts or reopening a direct planet link. A ship seen in transit reveals its current observable state. Its owner can inspect the trip destination and progress; the other player receives the current sighting without a private plan or hidden route.

## 11 · Assigned behavior

- When an owned ship travels during resolution, survey every planet at shortest distance at most 1.5 LY from the actual segment the ship traveled that turn, including endpoints and the exact radius boundary.
- When a surveyed planet is outside the player’s current vision at the end of that turn, save its final resolved ownership, biome, size, area, metal production, remaining deposit and buildings as that player’s latest observation.
- When the ship’s departure load changes its travel distance, use the actual segment traveled with that load. Every ship type retains the same 1.5 LY survey radius and the final segment stops at the destination.
- When a ship passes within range of ships, cargo or stockpiles and leaves them outside final current vision, the flyby stores no record of those ships, items or contents. The Sun retains its public visibility.

Use the resolved segment endpoints in physical LY and project onto the closed segment. A stationary ship still has its current point coverage. When multiple owned ships survey the same planet in one turn, the same final planet state supplies the observation. Test a building completed on the surveyed planet during that turn so the observer sees the final building state even after finishing outside scan range.

## 09 · Exact-budget fractional routes

The verifier found that reserving 0.10 LY followed by 0.20 LY against 0.30 credits rejected the second affordable trip. Treat the authoritative decimal prices and balances consistently across both planning entry points, construction reservations and settlement. Add this rule: “When the sum of pending prices and a new price exactly equals available turn-start credits, accept the new order and leave zero available. When the sum exceeds those credits, reject it and preserve existing reservations.” The 0.10 + 0.20 case must settle to zero with no income. Keep sub-cent local travel chargeable and reject genuinely insufficient balances. Display rounding must not control affordability.

## 09 · Monetary storage across turns

The reviewer found the opposite boundary as well: binary subtraction can present 1 minus 0.10000000000000002 as 0.9, admitting a 0.9 order that exceeds the balance. Carry the authoritative decimal amounts through reservation, settlement and storage using PostgreSQL numeric. Preserve the existing display contract as appropriate, while server decisions and both previews compare exact available funds. Verify an exact remainder after restart, both orderings of a fully funded pair, and a genuinely underfunded pair. This precision applies to all payable orders, including later shipbuilding.

## 09 · Foreign underway ships

For a foreign ship already underway, its current resolved position can be shown under the existing world projection. Its owner alone needs its destination, itinerary and remaining travel to operate it. Apply this projection when the journey is first introduced in 09. Add the requirement: “When another player can see a foreign ship in transit, their player view exposes its current sighting and omits its destination, route and remaining travel. The owner can still inspect the full trip.” This keeps the transport’s current observable state useful without exposing the owner’s future course. In 10, current vision determines whether the sighting itself is returned.

## 09 · Independent movement and accounting review

Body addresses identify destinations. Both endpoint types already store their physical positions in LY. Portal input and route pricing therefore need no conversion from the displayed address or orbital AU. The new ship-location constraint requires exactly one of a planet station, star station or active trip. The old ship initialization SQL can still insert a starting planet, keeping earlier migrations compatible.

The initial decimal correction still rounded available money and the worker’s accumulated change to binary floating point. With 1 credit and a reservation of 0.10000000000000002, it rounded the remaining 0.89999999999999998 up to 0.9 and admitted an unaffordable trip. With 1.1 credits and both charges, rounding the net change left 0.1 instead of 0.09999999999999998. These cases led to the ruling to preserve exact decimal balances from reservation through storage. A separate finding led to a new rule that limits foreign underway ships to a current sighting.

## 12 · Assigned behavior

- When a match starts, each home has one shipyard on a free permanent hex distinct from its command center and trade center. The command center can construct additional shipyards for 40 credits apiece.
- When an owner selects a shipyard present on their planet at turn start, they can privately plan one transport for 25 credits. The preview identifies the specific yard, destination planet, ship type and full price.
- When independent yards or command centers have pending orders, each actor reserves only its own action, and all their prices share the owner’s available turn-start credits.
- When a player cancels a pending shipbuild before planning closes, release that yard and its full price immediately. Other yard and command-center orders remain submitted.
- When a valid shipbuild resolves, charge its owner once and station one individually selectable empty ship of the ordered type at that yard’s planet. The ship first accepts an order on the next turn.
- When a player inspects a built ship, the same shared type template supplies thrust, empty mass, capacity and current speed as for a starting ship of that type. A shipyard uses dedicated shipyard hex art.

Keep order preview, cancellation and authoritative credit checks consistent with construction and movement. The first yard on a new home uses the first remaining site after its trade center. The full-home migration rule above preserves all previous constructions. A second yard becomes productive only after its own construction has resolved.

## 10 · Existing requirement revisions

- PVR-0001. When a player reads an observed planet, its visible metal production and remaining deposit come from the current or last observed state. The API omits the former metal, fertility, fuel, energy and maximum population fields.
- PVR-0002. When an observed planet surface is read in a fresh session or after server restart, each current or last-observed building retains its saved identity, type, planet and occupied hex.
- PLST-0002. When the player opens Planets, the default list contains planets whose current or last-observed owner is known to that player. Choosing All planets includes every public planet and shows only the metal production and remaining deposit available to that player.
- PART-0001. When a planet outside Sol is currently or previously observed as gas, it uses dedicated gas-biome artwork. An unobserved ordinary planet uses neutral artwork.
- Stockpile visibility. When stockpiles and items are present, both colony piles and their individual item histories are inspectable in current vision, both are hidden with no memory outside current vision, and the Sun’s stockpile remains public.

The first four rows revise the existing IDs in place. Record the stockpile rule for its owning entry point as soon as stockpiles exist in 15, and exercise it with actual contents in 15–20. In 10 verify ships with the current empty cargo representation are omitted outside coverage. Keep movement to publicly known destinations available even if the destination planet has unknown attributes.

## 09 · Implementation and mutation evidence

Implemented d4cd6f47. Move and Move here quote the same direct route from the two bodies’ stored positions in LY. The player can use the Ships page before departure, during travel and after arrival. Its address retains the selected ship. The worker applies one segment per turn, debits the frozen full price once, and saves the arrival station or the trip in the same transaction that advances the turn. Foreign underway sightings expose current position without the itinerary. Construction and movement share the turn lock and the exact available balance. PostgreSQL stores settled credits as numeric.

All ten assigned statements have named entry-point checks. Shared tests passed 60/60, backend integration 86/86, PostgreSQL concurrency 22/22, and frontend component tests 88/88. The frontend production build, three package typechecks and changed-file type-aware lint passed. The two tracked contention cases used competing movement and construction requests against 30.1 and 30.09999999999999998 credits. Both persisted the expected exact balance. The local Storybook [travel review](http://127.0.0.1:62392/?path=/review/) covers a quote and its first segment.

The official turn-resolution mutation run killed 35/35, with no uncovered mutants or errors. The [report](../../../packages/shared/src/turn-resolution/.stryker/reports/09-movement.json) is kept in this worktree. A [supplemental run](../../../packages/shared/src/turn-resolution/.stryker/reports/09-domain.json) killed all 26 travel calculation mutants and 5 of 6 decimal helper mutants, with zero uncovered. The remaining static mutant substituted the default decimal precision at module initialization. Running that substitution in an isolated module against the unchanged CRED-0001 test failed on the exact-budget assertion. The live implementation passed that same case. Travel tests include a nineteenth segment where binary multiplication would otherwise leave the ship short of the destination.

## 09 · Final diff review

Reviewed d4cd6f47d621e90c022b79d2bd627be0addd4f18 against all seven local criteria and the ten exact requirement and test names. Both movement entry points use the same quote, destination identity and owner-only pending order. The ship list retains an underway ship across reloads. A foreign sighting contains the current position and omits the itinerary. Stored orders capture departure speed and distance. The worker applies a charge only on departure and commits the ship update, credits and next turn together.

Independent runs passed all three movement and credit domain tests, six turn-resolution tests, three movement API tests, two PostgreSQL contention tests and eleven worker integration tests. The verifier also exercised the planning deadline during a real row wait, journey reload, old-schema credit migration and a failed settlement followed by worker retry. Exact credit comparisons preserve both a fully funded pair and a genuinely insufficient balance after restart.

The official turn-resolution mutation report killed 35 of 35. The supplementary domain run killed all 26 travel mutants and five of six credit mutants, with no uncovered mutants. Independently applying the surviving static precision change in a fresh process failed the unchanged CRED-0001 precision assertion. No review findings remain.

## 09 · Independent movement and player acceptance

Verified `d4cd6f47d621e90c022b79d2bd627be0addd4f18`. All seven local acceptance criteria passed. Final authenticated Chromium runs passed 15/15 and 4/4, including the maintained movement, construction, credits and ships scenarios.

1. Alice selected Transport T-01 at her home (45:78:15) and entered the Sun’s published 44:76 address. On the Sun’s map, Move here offered two co-located transports with distinct IDs. Both entry points identified the same ship, current station and destination. The real worker accepted planet-to-planet, planet-to-star, star-to-star and star-to-planet travel.
2. Both previews showed 4 LY per turn, 3 turns and the full 11.778857564626689-credit price. Bob’s player data and planet inspector showed the resolved station and no pending order. Travel and construction shared one budget in both interfaces and both orders of PostgreSQL lock acquisition. A 0.30 balance funded 0.10 and 0.20 in either order and settled to zero without income. A 0.29999999 balance rejected the over-budget trip. After settlement and a server restart, 0.89999999999999998 still could not fund 0.9. The populated upgrade preserved old ship IDs, stations and balances, including 0.10000000000000002, in the new numeric credit column.
3. At 64 thrust, raising total mass from 4 to 16 halved speed from 4 to 2. The worker took 2 and 4 turns respectively for 6.5 LY and charged 6.5 each time. Changing the template during another trip preserved its departure speed. The shared resolver clamped the final segment to the remaining distance.
4. The agreed transport, scout and colony template inputs produced empty speeds of 4, 8 and 4. One unit-mass item reduced transport speed by 10.56% and scout speed by 55.28%. Four items gave the transport 2.828427 LY per turn. The scout, zero-slot colony and cargo checks used their agreed template inputs. Playable scout and loading checks remain assigned to 12a and 17.
5. The worker arrived at the end of the departure turn for 1 LY at speed 1. At speed 2 it took two turns for 4 LY and three for 4.1 LY. The browser followed the three-turn trip to the Sun and, on the next planning turn, sent the ship to Earth. The one-turn local trip charged 0.00001581250741020957 credits.
6. The owner reopened the same Ships URL on a restarted backend and inspected the interpolated x/y, destination and remaining travel at 390px width. Bob saw the same current x/y and short ID. His API and UI omitted the destination, route and remaining travel. The sighting cleared on arrival. Two ships held independent orders. A failed settlement rolled back the trip and charge, and a real worker retry charged once.
7. Alice submitted and canceled from both entry points, including while ready with Bob still unready. The preview cleared, the ship stayed home and funds and action were available immediately. The server rejected cancellation after all-ready closure, after a waiting lock crossed the deadline and after departure. Replanning succeeded on the same turn.

## 09 · Acceptance

Accepted d4cd6f47 after the final reviewed and verified reports. An exact 0.30 budget funded 0.10 and 0.20 trips while genuine shortages remained rejected. The owner could find a ship en route after restart, and the observer saw only its current sighting. The 1, 4 and 4.1 LY examples arrived on turns 1, 2 and 3 under their specified speeds. All 35 resolver mutants were killed.

## 12a · Assigned behavior

- When the owner selects an eligible shipyard, Scout is a distinct 15-credit build option using the same private preview, reservation and cancellation as a transport. On resolution it creates one selectable empty scout at that yard.
- When a scout is inspected, it has one cargo slot, thrust 16 and empty mass 0.25. Under the shared speed formula it travels at 8 LY per turn empty and about 3.58 LY per turn with one mass-one item.
- When a scout moves, both movement entry points use its current departure load and the same 1.5 LY current and segment scan radius as other ships. Its faster empty trip surveys a longer actual segment per turn.
- When a new match starts, each player still starts with a transport. A scout becomes available through a shipyard build.

Exercise actual scout construction, movement and surveying here. Compare positive-load behavior through the shared mass and speed rules now. The ordinary load and unload UI provides the live cross-type comparison in 17 and 18.

## 13 · Assigned behavior

- When the owner selects an eligible shipyard, Colony ship is a distinct 35-credit option alongside Transport and Scout. The build uses the same private preview, reservation, cancellation and resolved empty ship placement.
- When a colony ship is inspected, it has zero cargo slots, thrust 64 and empty mass 4. It always travels at empty mass at 4 LY per turn and uses the same 1.5 LY current and segment scan radius as other ships.
- When a colony ship is stationed at turn start, its owner can move it through either entry point and cancel or replan before resolution on the same terms as other ships. It cannot carry any cargo.

Flying the colony ship to an unowned planet leaves it stationed there; 14 introduces the separate claim action. Its zero-slot restriction must also be tested through the loading entry point in 17.

## 14 · Assigned behavior

- When a colony ship is already stationed at an unowned planet at turn start, its owner can spend that ship’s action on a claim. The private preview identifies the specific ship and planet; arrival during N first permits a claim on N+1.
- When an owner cancels a pending claim before planning closes, remove the preview and that ship’s entry in the contest. It stays at the planet and can receive another order in the same turn.
- When one or more valid claims remain for an unowned planet at resolution, choose one winning ship with a seeded fair draw independent of submission order. Consume only that ship and leave each unsuccessful ship stationed there.
- When a claim succeeds, assign the winner as the planet’s sole owner and place one command center on its center hex. Its owner can first use the command center during the following turn.
- When a player sees the resolved planet or ships, its new ownership, center and remaining ships follow the existing current-vision and planet-observation rules.

A player can submit at most one claim for a given planet in the same planning turn. Two claims by the same owner target the same indivisible ownership change and would otherwise turn redundant submissions into an advantage in the random contest. Different owners may each submit their own private, valid claim. Claims spend the colony ship on success, with no additional credit price. Settling a colony grants its command center, not the home-only shipyard, trade center or transport.

## 15 · Assigned behavior

- When an owner constructs a mine for 15 credits, it occupies the chosen permanent site with dedicated mine artwork. A mine first extracts on a turn when it exists at turn start.
- When a turn resolves, each eligible mine extracts up to its planet’s metal production from the shared remaining deposit. Total extraction cannot exceed the remaining deposit or make it negative.
- When an owner changes a mine’s output setting during open planning, it takes no ship or building action. Private drop-off is the default; public pickup is the alternative. The saved setting applies to future batches until changed and never moves past output.
- When metal is extracted, each unit becomes one identifiable mass-one metal item in that mine’s selected pile with its producer recorded. Its first eligible turn for another order is the following turn.
- When a deposit is exhausted, it remains at zero and its mine retains its hex. A mine in any starting home system or in Sol produces no metal.
- When stockpiles and items are present, both colony piles and their individual item histories are inspectable in current vision, both are hidden with no memory outside current vision, and the Sun’s stockpile remains public.

When a final partial batch is shared by mines with different output settings, process eligible mines on that planet in ascending stable hex order. The first mine may exhaust part or all of the remaining deposit. This determines the output pile for every last unit without using submission time. At closure use the owner’s last saved setting for that batch. The setting concerns future output; existing inventory remains where it is. Check the intended timeline by claiming on N, building a mine on N+1, and seeing the first metal on N+2. Pile names indicate who can move items; players in scan range can inspect both piles.

## 10 · Independent observation review

A ship stationed at a star has a star ID and no underway position in the player view. The previous Ships list selected only foreign ships with underway positions, and the star map had no station inspector. The review identified both cases. The updated map uses the station inspector at the Sun and ordinary stars, while the Ships list includes the stationary sightings returned for that observer.

The observation table keys each record to its game, observing player and planet. Start and settlement save the final visible facts and buildings in the same transaction as the world changes. The historical backfill joins sources to bodies in the same game, uses the interpolated positions of underway ships, and preserves existing observations on replay. Account changes remount the query cache, and each player-view query also identifies the game.

## 23 and 26 · Fractional transport points and ties

Use each delivered item’s recorded distances for that item’s proportional split. Preserve the full entitlement for scoring and ranking. Round only the public display, normally to two decimal places. If different ranked totals would look equal at that precision, show enough detail to let players distinguish them. Equal earned totals share rank even when their contributing fractions arrived in different orders. Use competition ranking at the end.

Every legal shipment starts at a planet distinct from the Sun and requires positive travel before its permanent Sun unload. If a legacy or controlled delivery has zero total weighted distance, award its transport pool to the delivering ship’s owner so the full pool is allocated exactly once. The production and refining awards still use the item’s recorded contributors. Verify both the normal positive-distance path and the zero-distance disposition.

## 10 · Implementation and mutation evidence

Implemented d3f3184d. The authenticated projection retains all public body identities and locations. The union of owned planets and ships at their actual positions determines current coverage. The player’s memory stores planet facts and building instances in the start/settlement transaction. Outside coverage, the projection returns the saved observation or explicitly unknown facts. Visible foreign ships have no remembered record. The Sun exception applies to a ship stationed there; passing its position does not grant public visibility. Both star and planet stations use the same ship inspector. The planet list, full surface and map expose observation status, and movement still accepts an unknown planet’s public address.

The four revised requirements retain their IDs, with seven new named checks. Existing tests that assumed global home or ship visibility now use each participant’s own view or send a real transport to the tested location. The seeded 4-per-mine, 19-remaining sample is asserted after arrival. A complete comparison of the API snapshot with its predecessor confirmed unchanged names, addresses, IDs and physical positions across 621 systems and 3,158 planets. Exactly 53 planets had current facts and 3,105 were unknown. The player views contain no pending opponent orders. Piles, items, histories and the Sun’s stockpile will follow the recorded stockpile rule when actual inventory exists in 15–20.

Shared tests passed 62/62, backend integration 91/91, real PostgreSQL concurrency 22/22 and frontend component tests 88/88. All three typechecks, changed-file type-aware lint and the frontend production build passed. The [local Storybook review](http://127.0.0.1:62392/?path=/review/) covers known, remembered and unknown map art and co-located ships. A [dedicated vision mutation run](../../../packages/shared/src/turn-resolution/.stryker/reports/10-vision.json) killed 52 of 53, with zero uncovered or errors. The sole survivor forces the final nullable planet-station check true. Map lookup with a null key and the original false branch both return undefined, resulting in the same missing-station error. The [turn-resolution run](../../../packages/shared/src/turn-resolution/.stryker/reports/10-turn-resolution.json) killed all 35 mutants.

## 10 · Final diff review

Reviewed d3f3184d8906b263fea4f6b0a39432357f4d6fe1 against the three local criteria, seven new requirements and four revised requirements. Each exact text appears once in its specification and once in its named test. The verifier exercised unknown, current and remembered states, stale deposit sorting, a same-browser account switch, and foreign transports at the Sun and an ordinary star. Stored ship sightings and stockpile histories are outside this increment. Ships disappear when final point coverage is lost, apart from ships stationed at the public Sun.

The accepted changes put observation access in a transaction-bound repository, label the remembered surface at its hex inspector, restore the seeded rate of 4 and deposit of 19 in the player-view regression, and distinguish remembered ownership, unknown facts and observed unclaimed planets in the list regression. Every public identity and physical position in the seeded snapshot matched the prior revision. All six protected fields matched for 53 observed planets and were null for 3,105 unknown planets across 621 systems.

The independent scan check compared 1,000 generated source layouts with a squared-distance oracle and repeated the run with seed 60110. The final scan and vision API suites passed. The verifier’s PostgreSQL upgrade found all 18 expected game-player-planet records and preserved saved observations on replay. The turn suite killed 35 of 35 mutations. The vision suite killed 52 of 53 with no uncovered mutants. The remaining mutation looks up a null planet ID in a map with only non-null keys. It produces the same missing-station result as the original branch. No review findings remain.

## 10 · Verification interruption

A reported agent usage limit interrupted the verifier after the candidate browser and migration checks. The reviewer had already cleared d3f3184d. The checklist stayed open pending the verifier’s own final-head report. Resuming the existing assignment restored execution. The verifier reran the backend, migration and geometry checks on the committed revision and resumed the browser restart check.

## 10 · Independent vision and scouting acceptance

Verified `d3f3184d8906b263fea4f6b0a39432357f4d6fe1`. All three local criteria passed for the available gameplay. The committed browser runs passed 17/17 and 4/4, including galaxy, planet, ship, construction, movement and vision regressions.

1. An independent distance calculation matched all 60,205 planet views for 19 participants across fresh games with 1, 2 and 16 players. The two scan radii included exactly 3 and 1.5 LY and excluded points 0.00000001 LY beyond either boundary. Multiple colonies and ships contributed coverage from their current positions, including an underway ship. Twenty shared-geometry checks gave transport, scout and colony inputs the same ship radius across empty and loaded examples. A foreign ship stationed at the Sun was inspectable outside range. A passing ship, a ship stationed at Earth and the protected facts of Sol’s planets stayed hidden there. Public names, addresses and positions remained available.
2. Alice opened the unknown ordinary planet at 45:75:50 and saw a neutral marker, unknown facts and no invented surface. Scouting revealed Bob’s gas colony and command center. After Alice left, the map, list and direct planet page identified the turn-3 observation. A fresh backend and a new session retained the original building ID and empty site while Bob saw his completed trade center. Another planet remained listed as Bob’s with deposit 28 for Alice after Bob’s current view showed it unclaimed with deposit 91. The lists sorted these values independently. On return, Alice saw the updated owner, deposit and saved trade center. An additional in-range construction stayed private while pending and appeared with the same building ID for both players on settlement.
3. Two authenticated players compared API responses, galaxy and system markers, map art, list membership, sort order, ship inspections and direct links. A foreign transport in flight exposed its ID and current x/y while visible. Its destination and remaining travel stayed with its owner. Once it left coverage, the other player had no ship or cargo entry in the response or UI. Bob’s pending move from the public Sun also stayed private. Switching the signed-in account in one browser profile restored the correct participant’s view. PostgreSQL 18.4 upgraded a populated pre-vision database and seeded exactly 18 current observer/planet pairs across two matches with reused IDs, including an interpolated legacy ship position. Replay preserved the earlier observation contents, building identities and row versions after the ship moved away.

Ship cargo currently contains no items. Actual colony pickup/drop-off contents, item histories, absence of pile memory, populated foreign cargo and public Sun stockpile contents remain assigned to 15–20. Real scout and loaded-ship range will also be exercised when those controls exist.

## 16 · Assigned behavior

- When a player owns the colony at turn start, they can select specific items already in its private drop-off pile to release to public pickup. A visitor cannot transfer between piles, and direct transfer is one way only.
- When an owner plans a release, the private preview identifies the source colony, the exact selected items and the pickup destination. Already committed items cannot be selected for a second order.
- When a release resolves, move only the selected items, preserving identities and contributors. Items entering pickup on N are first eligible to load on N+1.
- When an owner cancels an open release, remove only that order and its preview, release its item commitments immediately and leave those items in their source pile unless assigned to another order.
- When another player observes the colony, current vision permits inspection of both piles and their histories. The owner’s planned release is private and pile contents have no memory outside current vision.

Release is a colony inventory operation. It spends no credits and uses no ship, mine, or command-center action. The item reservations are the limiting resources. Disjoint releases can coexist, and canceling one leaves every independent commitment unchanged. Use identifiers that let players distinguish individual items with the same material and producer.

## 10 · Acceptance

Accepted d3f3184d. The independent verifier reopened saved observations on the committed code and confirmed the current, remembered and unknown states through both accounts. All current-position scenarios passed. The actual inventory and loaded-scout checks remain attached to their later playable increments.

## 17 · Assigned behavior

- When a ship is stationed at a colony at turn start, its owner may use that ship’s action to select individual items already in an eligible pile. A visiting ship can load only from pickup; a colony owner’s ship can load from either pile.
- When the owner plans a load, show that ship, the exact selected items, their source piles and the planned slot usage privately. Select at least one distinct eligible item and no more than the ship’s free cargo slots. Each metal or alloy occupies one slot.
- When a player has already committed an item to a pending order, reject another commitment for that same item by that player while preserving their other orders. Items produced, released or unloaded on N are first eligible to load on N+1.
- When different players request the same pickup item, choose one eligible requesting ship at random for that item independently of submission time. Load uncontested items that still fit even if another selected item was lost.
- When a load resolves, move only the awarded items from their source piles to the ship, preserving identity and history. Increase departure mass only by those items’ mass, so the next trip uses the new speed.
- When an owner cancels a pending load before planning closes, release that ship’s action, planned slots and item requests immediately. Other ships remain eligible and no mass or cargo changes until a valid load resolves.

A transport has four slots, a scout has one, and a colony ship has none. Run the ordinary load controls with the same mass-one metal on empty scout and transport, compare their next trip previews and actual survey lengths, and repeat the 10/11 visibility cases with real cargo. A same-owner request must not double-commit an item even across different ships. Different owners’ requests stay private until the per-item fair draw. At the Sun all items are permanently ineligible for load.

## 11 · Inclusive segment boundary

Two independent examples exposed rounding at exactly 1.5 LY: a translated diagonal and a horizontal segment 3.5777087639996634 LY long passing a planet at (2, 1.5). Both planets should be observed. Preserve the inclusive physical boundary under translation and rotation and keep representably outside points outside. Compare relative coordinates robustly at the decision boundary and include both reproductions in the relevant property cases.

## 11 · Consistent point and segment range

The reviewer found that rounding a Euclidean distance can classify (-1.5, 0.00000001) as in range of a ship at the origin, even though its distance exceeds 1.5 LY. Use the same inclusive decision for a stationary scan, a segment endcap and current vision at the end of travel. Apply it to the existing 3 LY planet radius as well. This preserves VIS-0001’s existing wording. Check the point just outside a fractional horizontal segment and check that an exact-endcap rejection cannot reappear through the final current-vision projection.

## 11 · Legacy observation boundary

The unpublished 10 backfill also uses rounded PostgreSQL point distance. Correct the maintained backfill and its packaged copy for installations applying it for the first time, and verify the populated 09-to-latest upgrade. Preserve observations already recorded by an existing 10 database. They have no historical source position with which to distinguish a legitimate prior sighting from a rounded boundary case. Later turns will correctly refresh them when observed. This historical ambiguity is a limitation for human review.

## 11 · Independent geometry review

For the segment from (33, 63) to (36, 67), the planet at (33, 65.5) lies exactly 1.5 LY away. Reconstructing the nearest point in absolute coordinates gives 1.5000000000000058. A relative-coordinate implementation passed 30,000 quarter-LY layouts, including reversed segments, but additional near-boundary checks found 348 disagreements in 21,000 comparisons with an independent exact binary64 oracle. A segment of length √2 admitted the first representable value above 1.5 on its perpendicular. An end cap admitted (-1.5, 0.00000001) relative to the origin.

The PostgreSQL-compatible migration fixture reproduced the end-cap problem for both 1.5 and 3 LY. The rulings above extend the correction to point coverage and future installations applying the legacy backfill. An existing observation has no historical source coordinates from which to reconstruct its original coverage.

## 18 · Assigned behavior

- When a ship is stationed at a colony at turn start, its owner can use its action to unload selected distinct items already aboard. A visiting ship can unload only into private drop-off, and the planet owner’s ship can choose drop-off or public pickup.
- When a ship is stationed at the Sun, the same unload action delivers selected items into its single public drop-off pile. Every delivered item remains individually inspectable and permanently ineligible for pickup.
- When the owner plans an unload, the private preview identifies the ship, selected cargo items and destination pile. Canceling before planning closes frees its action, keeps the selected items aboard and preserves the current load and speed.
- When an unload resolves, move only its selected items with identities and contributor history intact. Remove their mass from the ship and use the resulting mass for its next move. Incoming items at a colony can first be targeted on the following turn.
- When a ship unloads, loads a return shipment and departs, those actions require three different planning turns. A canceled Sun unload contributes no material, progress or points.

The Sun accepts the same unload order as a colony but offers no return pickup. Keep a successfully delivered item permanently in the Sun pile. This is the common delivery event for 21–24. Repeat the actual scout/transport speed and visibility checks after a partial load is removed and again after the ship is empty.

## 19 · Assigned behavior

- When a ship travels a resolved segment of X LY, append that actual distance for the ship’s owner to the history of each individual item that was aboard during that travel. Detours, repeated legs and the clamped last segment all count.
- When a player can inspect an item under the vision rules, they can inspect its producer and successive haulers and distances. Transferring an item between ship and pile preserves its identity and entire history.
- When several items share a trip, each records its own actual LY independently of shipment size, other cargo or previous history. At refinement an alloy begins its own history and its source histories are retained as they were.

Use actual settled segment endpoints and the turn-start cargo, including departure and final arrival. A retry adds no duplicate leg. Transfers, stationary turns and private movement previews add no distance. Preserve successive different haulers in the visible history; the score in 23 will aggregate their contributions per delivered item.

## 18–25 · Delivery identity across upgrades

The Sun stockpile persists each item permanently. Record the delivery turn and the delivering ship owner when the item first enters it. These facts distinguish a valid delivery from an attempted or canceled unload and support the later one-time totals, finishing-turn checks and zero-distance fallback. Match each effect to the delivered item so retries do not count it twice. When adding progress or a scoring category to a saved match that already has Sun inventory, derive that category exactly once from those deliveries and their available provenance. Preserve the other categories. For cargo that predates recorded hauling history, preserve known facts and start measuring from the first actual recorded segment. Do not invent earlier distances.

## 11 · Final diff review

Reviewed 74976b50b9aab8a6647623f7fb68a98c8f42bddc against the three local criteria and four exact requirement and test names. The resolver uses the ship’s stored departure load and the endpoints of the movement completed on that turn. Overlapping surveys by the same owner produce one planet ID. The worker reads and saves final planet facts and buildings after movement and construction, inside the guarded settlement transaction. The API retains its final-position filter for ships and private plans. A ship passing the planet leaves no remembered ship or cargo. The Sun exception continues to apply.

The corrected code matched all 21,000 near-boundary segment comparisons and 10,500 point comparisons against the independent exact binary64 oracle. The SQL helper decoded 211 values exactly, including subnormal, negative and maximum finite values. The verifier exercised the real PostgreSQL upgrade and confirmed that new legacy installations seed the corrected 14 observations in its fixture. Reopening an existing installation preserved all 18 earlier observations and their row versions, as required because their historic source positions are unavailable. Independent geometry, turn resolution, worker and authenticated vision suites passed. The end-to-end exercise reaches a remembered survey through the normal planet inspector.

The official turn mutation run killed 47 of 47. The geometry suite killed 123 of 144, with zero uncovered. The new lower-edge case killed the mutation that excluded the exact lower boundary. The remaining mutations weaken optional bounding-box shortcuts, give the same exact distance at an endpoint, perform an equivalent missing-station lookup, or change all signs together or the sign of zero. No review findings remain.

## 11 · Implementation and mutation evidence

- Committed `74976b50`. Resolution groups the planets surveyed on each ship’s actual closed segment by owner. Settlement saves final planet facts and buildings after applying construction and movement, inside the transaction guarded against duplicate resolution. The player can reopen a passed planet and see its observation turn. The departure endpoint can advance a previous timestamp by one turn.
- Shared tests passed 64/64, backend integration 93/93, PostgreSQL concurrency 22/22, all three package type checks and scoped type-aware lint. The maintained flyby browser scenario passed. The independent verifier exercised simultaneous surveys, rollback and retry, and reopening the remembered planet with authenticated players.
- The [turn-resolution mutation report](../../../packages/shared/src/turn-resolution/.stryker/reports/11-turn-resolution.json) killed all 47 mutants. The [focused geometry report](../../../packages/shared/src/turn-resolution/.stryker/reports/11-survey.json) killed 123 of 144, with zero uncovered, timeouts or errors. Surviving mutants 64–66, 70, 74, 80–86, 91, 96, 101 and 106 weaken or remove bounding-box early exits. The exact distance comparison then returns the same result. Mutants 117 and 125 transfer equality between mathematically identical endpoint and line tests. Mutant 49 changes only the sign of zero, and 50 reflects every coordinate globally, preserving distances and projections. Inherited mutant 12 looks up a null planet ID, producing the same missing-station result. The lower-edge regression killed mutant 97.
- Both current coverage and the survey use exact binary64 coordinates at the inclusive boundary. The reviewer compared 21,000 segment and 10,500 point checks with an independent rational oracle. The maintained and packaged legacy backfill also compare the exact stored coordinates. The upgrade keeps existing observations where historical positions cannot be reconstructed. Actual item, cargo and stockpile visibility remains assigned to the relevant inventory increments.

## 12 · Pending orders during the home upgrade

Treat a hex reserved by a still-submitted construction order as unavailable when granting a missing home shipyard. If all normal sites are occupied or reserved, append one stable outer site under the existing legacy-home rule. Preserve the pending order, its selected hex, its price and the existing buildings. Exercise settlement after the upgrade to confirm both the granted yard and the separately paid construction persist.

## 11 · Independent flight, observation and upgrade acceptance

Verified `74976b50b9aab8a6647623f7fb68a98c8f42bddc` with PostgreSQL 18.4, the production worker and authenticated Chromium clients. The maintained flyby, vision and movement scenarios and both independent departure scenarios passed. After a backend restart, a fresh three-player browser run passed all four checks including authentication.

- **Travel geometry.** The corrected predicates matched 38,590 independent exact comparisons. Six matches produced 1,292 planet-by-turn checks against actual before/after ship positions. Coverage included diagonal and reversed segments, inclusive side and endpoint boundaries, just-outside points, overlapping sweeps, varied load and speed, and the final shortened leg. A target beyond the final endcap remained unknown. The tests exercised prepared departure snapshots for scout, colony and loaded transport capabilities. Normal scout creation and actual player cargo loading are follow-ups for 12a and 17.
- **Remembered planet.** On an unmodified multiplayer map, the sixth leg from `43:75:15` toward `46:57` passed the other player's home at `45:78:15` at 1.169 LY. The endpoint distances were 2.965 and 1.730 LY. The observer could inspect the trade center built during that same turn. In the controlled three-player game both endpoints were 2.5 LY from a colony exactly 1.5 LY from the segment. Its saved turn-three facts and building ID survived a restart and direct reopening. A later building and deposit change became visible on re-entry at turn seven. The third player still saw Unknown. A forced observation-write failure rolled back movement, construction and memory together; a successful retry wrote each once.
- **Final vision.** The passing foreign transport was absent from the remembered planet and raw ship list, and became inspectable when the observer returned. Public Sun ships remained inspectable. Stored flyby observations contained planet facts and buildings only. Live cargo and stockpile contents require the inventory increments 15–20.
- **Populated upgrades.** An actual 09-to-latest startup seeded 14 observation rows at the exact 1.5/3 LY boundaries, including the position of a loaded underway ship. Separate startup from original 10 retained all 18 existing rows, including earlier near-edge records. Row identities, observation turns, recorded facts and row versions survived repeat startup and backfill replay.

## 11 · Acceptance

Accepted 74976b50. The verifier independently checked 38,590 closed-segment cases and 1,292 worker planet/turn cases, plus a real generated-galaxy flyby, fresh sessions and PostgreSQL upgrade. All three criteria passed with actual inventories and playable scouts scheduled for their introducing increments. The resolver killed 47/47 mutants; the report accounts for the 21 equivalent geometry survivors.

## 20 · Assigned behavior

- When a refinery is built for 25 credits, it occupies its permanent site with dedicated refinery art. A refinery present at turn start may receive one order from its owner and stays idle without an order.
- When an owner plans a refinement, select exactly four different metal items already in that colony’s private drop-off pile at turn start. Default the output to drop-off and allow pickup. The private preview identifies the refinery, the four inputs and the chosen output pile.
- When an item is reserved for release, loading or another refinery by that owner, reject a conflicting refinement without altering existing plans. Independent refineries can each refine four disjoint inputs in the same turn.
- When an owner cancels a pending refinement before planning closes, release the refinery and its four item reservations immediately. The metals remain in drop-off and can be used in another plan that turn.
- When a valid refinement resolves, consume only its four selected metals and create one separately identifiable alloy in its chosen output pile. Inputs delivered or mined during N and alloy produced during N first become eligible for another action on N+1.
- When a visible alloy is inspected, it records the refinery owner and exactly four source components. Each component retains its own identity, producer and haul history at refinement. The alloy occupies one cargo slot, has mass one, and begins its own haul history at zero.
- When a ship carries an alloy after refinement, append its actual LY only to that alloy’s own history. The four component histories remain unchanged.

Refining costs the four metal inputs and one refinery action. There is no additional credit charge. Preserve the refinery owner and the four individual source histories so two producers, earlier haulers and a later alloy carrier can each be credited on delivery. Inspecting a component inside the alloy does not make it available as a separate transferable item. Use real multi-player handoffs for this check.

## 12 · Individually selectable built ships

Keep distinct match-scoped ship IDs for independently built ships, including two transports completed on the same turn. The implementer proposed a short production-turn identifier plus a stable ordinal. Base the ordinal on stable actors rather than request arrival, preserve the starting ship IDs, and regenerate the same IDs on worker retry. The UI must let a player select the intended ship without ambiguity when several transports are at the same station.

## 21 · Assigned behavior

- When a match starts, the public Dyson swarm at the Sun has zero progress and a target of 12 times its actual starting participant count. The target is fixed for that match.
- When an ordinary Sun unload resolves, add one progress for each delivered metal and six for each delivered alloy exactly once. Loading, refining, staging at colonies and canceled deliveries add no progress.
- When several Sun unloads resolve together, count every eligible item even if an earlier item crosses the target. Show the same total and target to every player and keep each delivered item inspectable.

## 22 · Assigned behavior

- When one metal is delivered to the Sun, award one production contribution point to that individual metal’s recorded producer, regardless of who delivered it.
- When an alloy reaches the Sun, award one production contribution point for each of its four recorded source metals to that source’s producer. Each source contributes exactly once.
- When Sun deliveries resolve, update every participant’s public score for all delivered sources on that turn, including deliveries above target. Creation, refining and transfers elsewhere award no production points.

## 23 · Assigned behavior

- When a delivered metal has positive recorded hauling distance, allocate its one transport point among its haulers in proportion to their actual recorded LY for that item.
- When a delivered alloy has positive weighted distance, allocate its six transport points in proportion to each hauler’s recorded LY across all four component histories plus four times that hauler’s LY on the alloy itself.
- When a delivery has no positive hauling distance, allocate its whole transport pool to the delivering ship’s owner. Other delivered items in the same turn use their own histories independently.
- When deliveries resolve, the public transport score includes every transport share from those items exactly once, including finishing-turn overshoot. Preserve fractional entitlements for later totals and ranking.

## 24 · Assigned behavior

- When an alloy enters the Sun’s stockpile, award exactly two refining contribution points to its recorded refinery owner, even if another player delivers it.
- When refining creates an alloy, when it is handed off away from the Sun, or when a raw metal reaches the Sun, award no refining points.
- When several alloys reach the Sun, update the public score once per alloy, including finishing-turn overshoot, and preserve each alloy’s inspectable refinery attribution.

## 12 · Production ordinals and foreign visibility

The reviewer found that a game-wide ordinal can expose another participant’s out-of-range production. If a player builds only one ship and receives ordinal two, they know another build occurred that turn. Revise the identity ruling to use a stable public participant discriminator and an ordinal local to that participant’s own builds on the turn, or an equivalently independent stable identifier. Keep labels short, match-unique, independent of request timing and reproducible on retry. A player must receive the same own ship identity whether or not a hidden opponent builds concurrently.

## 12 · Independent shipyard review

A game-wide build ordinal could tell a player that an unseen rival also built a ship. The corrected resolver uses the public participant order, turn, and an ordinal based on that owner’s yards. An independent replay of 250 generated matches checked 5,374 launches across 2,235 participant outcomes. Reversing order arrival, reversing the participant list and removing all other participants’ builds preserved each owner’s IDs, destinations and charges.

The initial shipyard panel retained the selected transport after cancellation and immediately displayed its old draft price again. The updated panel resets the draft when the chosen yard, planning turn or submitted order changes. The interactive planet surface also supports both command-center and yard planning. The shipyard sprite shows a purple dock with a transport and cranes, distinguishable from the blue command center and copper trade center.

## 25 · Assigned behavior

- When a turn resolves, apply every valid Sun unloading order and all production, transport and refining awards before deciding the shared outcome. Item processing order and submission time cannot change which deliveries count.
- When final progress for the turn reaches or exceeds the fixed swarm target, record shared success on that turn, including when the completing turn is 100. Preserve the full progress, including overshoot.
- When turn 100 resolves below the target, record a shared loss for every player. Turn 100 remains playable through its normal resolution; turn 101 never opens.
- When a match ends, show the same settled outcome, progress and target to every participant, including a solo player. Keep the final game readable and reject further orders, cancellations, readiness changes and turn advancement.

Make the fixed turn-100 deadline and public swarm objective visible before play in line with the accepted bounded-length decision. Decide success before timeout on turn 100, but only after every valid delivery and award has settled in the same transaction. A worker retry must retain one ending with the same full final totals.

## 26 · Assigned behavior

- When the swarm is completed, show each participant’s production, transport and refining points and total from all valid deliveries through the finishing turn.
- When a successful match is ranked, sort players by their full total contribution points and use competition ranking. Equal totals receive the same rank and occupy that many places, and every player tied for first wins.
- When a solo player completes the swarm, show that player as first with the same score breakdown. When turn 100 ends without completion, show a shared loss for all participants.

Two equal first-place totals followed by a lower total produce ranks 1, 1, 3. The deterministic presentation order inside a tie must not change the shared rank or winner status. The public breakdown and the final total use the same scoring source. No tie-breaking bonus or subsequent turn is permitted.

## 12a · Relative slowdown and restoration

Add this explicit comparison alongside the four scout requirements: “When an empty scout and an empty transport each take the same mass-one item, the scout loses about 55% of its speed and the transport loses about 11%. Removing the item restores each ship’s original empty speed.” Exercise it through the shared departure and inspection entry points now and the ordinary inventory controls in 17 and 18. The shipyard’s existing transport requirement remains valid alongside the new scout option.

## 12 · Implementation and mutation evidence

- Committed `ce4a0b68`. A command center can reserve 40 credits for an additional shipyard. Each already operating yard can privately reserve 25 credits for one transport. The player view and all three paid planning operations share one exact available-budget calculation. Canceling resets only the selected actor’s order, price and draft.
- The worker settles ship launches, income, construction and movement with the same turn guard. Built ship IDs combine the participant’s public seat, production turn and owner-local ordinal sorted by yard identity. Changing or reordering another participant’s builds cannot affect the owner’s IDs. The inspector derives current speed from the same shared formula used for movement. The purple dock and gold cranes identify the yard on the surface.
- Fresh home worlds use site 2 for the shipyard. The populated upgrade preserves both building identities and pending order targets and quotes, selects the first unused and unreserved site, and adds exactly one outer site only when an older home is full. The enum transition converts both building and pending construction columns in the startup migrator’s single transaction. Tests using the former first empty starting hex now use site 3. Construction fixtures that require multiple free sites use seed 2.
- Shared 65/65, API and worker integration 97/97, real PostgreSQL concurrency 22/22, frontend stories and component checks 87/87. All package type checks, scoped typed lint, the production frontend build and staged checks passed. The [turn-resolution mutation report](../../../packages/shared/src/turn-resolution/.stryker/reports/12-shipyards.json) killed 62 of 62 mutants, with zero surviving, uncovered, timed out or erroneous cases. The seeded replay property changes player and order enumeration, removes a rival’s builds, and checks each owner’s exact debit and the launch location, type and ID for each transport.

## 12 · Final independent clearance

Reviewed `ce4a0b68770601ef425b85a144edec30004100fd`. The player view and all three order paths use the same transaction-scoped budget calculation. The maintained and packaged home backfills match byte for byte. The populated PostgreSQL upgrade preserved existing occupied and reserved sites and the worker subsequently settled the original orders. The final turn-resolution report records 62 kills from 62 mutants. The six named requirements, private actor selection and cancellation, independent launch identities, cutoff races and rollback evidence have no open findings.

## 12 · Independent shipyard acceptance

Verified `ce4a0b68770601ef425b85a144edec30004100fd` with PostgreSQL 18.4, the real turn worker and two authenticated Chromium players. The normal two-player walkthrough used a generated galaxy and no database edits. The shipyard, construction, planet, ship and flyby browser checks and independent walkthrough passed 12/12. Fresh authenticated sessions after restarting the service passed 4/4, including the owner’s 390-pixel-wide inspector.

- **Home and additional yards.** All 19 homes across solo, two-player and full 16-player starts had one command center, trade center and shipyard on three different sites. Coordinates and areas matched the pre-yard generator. The purple hangar with yellow cranes had dedicated artwork. A 40-credit command-center order built a second yard on its chosen hex. Its controls became available the following turn.
- **Private production and settlement.** The selected yard displayed its hex, planet, address and 25-credit transport choice. One transport build and one yard construction left 35 of 100 credits available. Resolution left 45 after income. The new ship had a distinct ID and accepted a real move on the next turn. An observer who flew seven turns to the colony saw its resolved ships and buildings. The observer’s raw view and UI showed no pending ship or construction order. On departure the observer retained the yard observation and lost the ship list.
- **Template and identity.** Starting and built transport inspectors agreed on thrust 64, empty mass 4, four cargo slots, empty cargo and speed 4 LY/turn. An isolated template change affected existing and built ships without rewriting their rows. Shared scout and colony profiles gave one and zero slots and empty speeds eight and four. Player production of those types belongs to 12a and 13. Eight real settlements showed the same one or two owner launch IDs with a hidden rival order absent, submitted first, submitted last or canceled.
- **Independent actors and shared funds.** Two 25-credit yards, one 30-credit building and a 0.1-credit move exactly exhausted 80.1. A balance smaller by 0.00000000000000001 failed. Competing shipbuild and movement or construction requests could reserve the shared funds only once. Two paid yards on separate colonies each stationed a ship at their own planet. At 20 credits available the second yard displayed the shortage and disabled its build button.
- **Cancellation and retry.** Canceling while ready cleared the selected type and preview, restored the full 25 credits and freed that yard. The other yard and command-center plan remained. One canceled order produced no ship. Both a submit and a cancellation blocked until after the deadline were rejected. A forced settlement failure rolled back motion, charges, construction and launches. Retry settled them once. Reopened player sessions retained the ships, yards and balance.
- **Populated upgrade.** The real 11-to-12 migration assigned the first free site, preserved intact minimum-area homes, and expanded a fully occupied three-site home and a three-site home with the last hex reserved to area four. The granted yards retained their IDs on replay. Existing paid construction orders kept their IDs, costs and reserved sites and subsequently settled there. The already-closed turn’s reserved last site remained available to its paid build.

## 12 · Acceptance

Accepted ce4a0b68. All five criteria passed. Nineteen new homes retained their existing areas and had three separate starting buildings. The verifier compared eight real settlements with and without hidden rival production and confirmed unchanged own ship identities. The rare populated-home extension and reservation cases passed the actual upgrade and subsequent paid construction.

## 12a · Independent scout review

The two move controls keep the selected ship and destination and submit the same authoritative price and speed. I replayed 600 empty, mass-one and unloaded scout and transport departures against independently computed speed, duration, point radius and actual swept segment. All 86,400 point and segment comparisons passed, including the inclusive lateral edge and the adjacent representable coordinate. Both loaded ships travel at approximately 3.578 LY per turn, compared with 8 and 4 empty. The shared inspection and departure paths both restore the empty values after removal.

The populated PostgreSQL upgrade preserved prior ship IDs and pending transport quotes. Its worker settled the existing orders, then launched a distinct scout. In separate real matches the faster empty scout remembered a planet 1.5 LY from the middle of its first leg. The transport and mass-one scout did not reach that planet, and neither lateral nor endcap near misses produced an observation. An opponent received no private plan.

## 12a · Final independent clearance

Reviewed `b87857e2c8ddcee200a69ce7d88d08a0c7b75fd2`. The five exact specification rows match their retained tests. My focused reruns passed all eight resolution checks, four travel and inspection checks, seven yard and movement API checks and the new start check. The maintained and independent browser runs passed 11/11 and the fresh-service run passed 4/4, including private orders, both move controls, distinct scout labels and a real flyby. Both mutation reports contain only kills, 62 for turn resolution and seven for scout inspection and departure. No open findings.

## 13 · Arrival before claiming

Add this arrival requirement: “When a colony ship arrives at an unowned planet, it remains individually selectable at that planet and the planet remains unowned. Arrival does not issue a claim.” The owner must be able to distinguish the ship’s station from ownership of the planet. Increment 14 adds the separate claim action.

## 12a · Implementation and mutation evidence

- Committed `b87857e2`. A yard can reserve 15 credits for a scout or 25 for a transport. Stationed ships, the owner’s fleet, visible foreign sightings, and both movement entry points identify each by type and permanent ship ID. The additive enum migration enables saved scout orders and ships. New matches continue to grant only transports.
- A scout has thrust 16, empty mass 0.25 and one cargo slot. Empty speed is 8 LY per turn. A mass-one load reduces it to 3.577708764 LY per turn, a 55.28% reduction. A transport carrying the same mass drops from 4 to 3.577708764 LY per turn, a 10.56% reduction. Removing the item restores both empty speeds. The inspector’s profile and route quote use the same mass-based rule. The maintained interactive story displays a supplied one-slot load and its speed. Ordinary loading and unloading remain scheduled for 17 and 18.
- The authenticated browser scenario builds and inspects a real scout, cancels its coordinate-based order, compares the destination’s Move here quote, and sends it to the Sun. The first resolved 8-LY segment records planet 247692 at `45:82:50` as last observed on turn 3. The established 1.5 LY survey and current-position rules apply to both types. Mixed scout and transport launch replay checks owner-local identity and order independence.
- Shared 67/67, backend integration 99/99, PostgreSQL concurrency 22/22, frontend stories and component checks 87/87. All package type checks, scoped typed lint, production frontend build and staged checks passed. The [official turn-resolution report](../../../packages/shared/src/turn-resolution/.stryker/reports/12a-turn-resolution.json) killed all 62 mutants. The [focused inspection and departure report](../../../packages/shared/src/turn-resolution/.stryker/reports/12a-scout-profile.json) killed all seven. Both campaigns had zero surviving, uncovered, timed-out or erroneous mutants.

## 12a · Independent scout acceptance

Verified `b87857e2c8ddcee200a69ce7d88d08a0c7b75fd2` with two authenticated Chromium players and PostgreSQL 18.4. The maintained scout, shipyard, ships, movement and flyby scenarios and independent departure walkthrough passed 11/11. The fresh-backend return flight and foreign-planet inspection run passed 4/4, including authentication.

- **Shipyard.** The player could distinguish Scout at 15 credits from Transport at 25. Reserving a scout lowered available credits from 100 to 85. Canceling while ready restored 100 and reset the selector. Resubmission produced one empty scout at the yard and a balance of 95 after income. Two eligible yards could also complete both types together for 40 credits, with distinct IDs.
- **Inspector.** The stationed scout showed its owner, location, thrust 16, empty mass 0.25, one slot, empty cargo and 8 LY/turn. A second player inspecting it at their own home saw its resolved type and position. Their UI offered no controls for the foreign scout and its next submitted move remained absent from their player data.
- **Cargo effect.** Shared inspection and travel quotes, plus four real worker departures, agreed. A mass-one departure snapshot reduced scout speed from 8 to 3.577708764 LY/turn (55.28%) and transport speed from 4 to 3.577708764 (10.56%). Removing that mass restored the respective empty speeds. These were controlled load snapshots. Player loading and unloading remain assigned to 17 and 18.
- **Travel and survey.** Both movement controls quoted the same scout trip. On the unmodified map the scout and transport left `43:75:15` together for `45:90:40`. The scout’s first 8-LY leg passed `44:91:25` by 1.359 LY and remembered it at turn three. The endpoints were 1.893 LY away for the scout and 3.006 for the transport. Restart preserved their identities and in-flight positions. The scout arrived, flew back using Move here and visited the rival home. In separate identical worker fixtures the empty scout alone surveyed a planet exactly 1.5 LY from its longer segment. A lateral target one floating-point step outside the boundary and a target just beyond the endcap remained unknown.
- **Starting fleets and upgrades.** All 25 checked starting participants across solo, multiplayer and full 16-player games had one transport at their own home. The populated 12 upgrade preserved five existing transports, an active trip, a movement order and both pending transport builds. The worker completed both at their original price and subsequently produced a scout. Repeated startup preserved all ship IDs and types.

## 12a · Acceptance

Accepted b87857e2. New matches continued to grant transports. Independently built scouts traveled 8 LY empty compared with 4 LY for transports, while the same mass-one item caused the predicted 55.28% and 10.56% losses. Both movement entry points, final observations and restarted state passed.

## 13 · Independent colony ship review

The shipyard exposes the three real ship types at their own prices and persists the ordered type. A fresh start still creates a transport. The owner-local launch ordinal keeps each C-prefixed ship selectable across retries and hidden rival builds. I replayed 640 mixed launches and 160 routes with 440 resolved legs. All 14,080 exact point and swept-radius comparisons agreed, including the 1.5 LY edge, near misses and shortened final legs.

Inspection and route quotation now both require a ship capacity and reject a nonempty manifest for the zero-slot colony ship. A zero-mass item still uses a slot. The unladen profile and quote agree on thrust 64, mass 4 and speed 4 LY per turn. The real populated upgrade retained prior scouts, transports, their stations or routes and competing paid orders. Its worker settled the original quotes before launching the new type. Private yard and movement cancellations restored exactly 35 and 9.125 credits in the independent PostgreSQL run. Arrival and the following turn left the planet unowned with an empty surface.

## 14–15 · Claim targets and fixed deposits

Any unowned planet is a valid claim target for a colony ship already stationed there at turn start, including a planet in Sol or in a starting home system. Stars, including the Sun, cannot be claimed. Claiming a planet changes its owner and installs a command center. It preserves the planet’s stored metal rate and remaining deposit and has no effect on neighboring planets’ deposits. The zero-metal restriction refers to the starting home systems and Sol at generation, so a new colony in another system can operate its existing deposit.

## 13 · Implementation and mutation evidence

- Commit `eb5eb68676ec64528a45888c495d320797697945` adds the 35-credit Colony ship yard option, stable C-prefixed identities and the enum member. Existing ship and order rows retain their values. Inspection and departure both validate item count against the template’s cargo slots. A single massless item also exceeds the colony ship’s zero capacity. The numerical speed formula remains shared.
- Verified the exact YARD-0005, SHIP-0002, FLET-0005 and PVR-0015 scenarios. The seeded browser regression distinguishes the ship owner from the unclaimed destination after a real arrival and reload. Shared tests passed 68/68, backend integration 101/101, PostgreSQL concurrency 22/22 and frontend browser/component tests 87/87. Workspace typechecks, changed-file type-aware lint and production frontend build passed.
- Stryker killed all 62 official turn-resolution mutants and all 19 focused inspection, capacity and travel mutants. Both reports have zero survivors and zero uncovered mutants. Local reports are `packages/shared/src/turn-resolution/.stryker/reports/13-turn-resolution.json` and `13-colony-profile.json` in the same directory.
- Increment 17 must repeat the rejection through the player-facing load command for an otherwise eligible item. This increment checks the shared inspection and departure boundaries and the actual settled empty ship.

## 13 · Final independent clearance

Reviewed `eb5eb68676ec64528a45888c495d320797697945`. The four approved rows match their exact retained test names. Nine yard and movement API checks, sixteen shared resolution, profile, travel and vision checks and the shared typecheck passed independently. The corrected browser scenario passed both entry points and distinguished the ship owner from the planet owner after arrival and reload. The published local reports record 62/62 turn-resolution kills and 19/19 inspection, capacity and travel kills. No open findings.

## 13 · Independent colony ship acceptance

Verified `eb5eb68676ec64528a45888c495d320797697945` with PostgreSQL 18.4, the production turn worker and two authenticated Chromium players. The independent generated-map walkthrough and maintained colony ship, scout, yard, movement and flyby scenarios passed 11/11. The fresh-service arrival run passed 4/4, including authentication. A previously ambiguous test locator was corrected to select the planet’s Owner separately from the selected ship’s Owner.

- **Build.** The owned yard displayed Colony ship at 35, Scout at 15 and Transport at 25. The colony build reserved 35 privately and stationed one distinct colony ship at the yard. A fixed quote stayed 35 through settlement. In a separate match an isolated price setting of 37.25 changed both the quote and the charge.
- **Movement and arrival.** Both entry points quoted the same trip from `43:75:15` to `45:77:15`. Restart preserved the starting transport ID, colony ship ID and in-flight progress. After six 4-LY-or-shorter legs, both players could select the colony ship at its destination and distinguish its owner from the planet’s Unclaimed label. After another stationary turn, ownership, resources and buildings were unchanged. The owner then flew the ship away. The observer saw the resolved ship without getting its pending order or movement controls.
- **Capabilities and survey.** Inspection showed zero slots, empty cargo, thrust 64, mass 4 and speed 4 LY/turn. Shared inspection and travel quoting rejected a single item even at zero mass. The real worker surveyed a lateral point exactly 1.5 LY from the second segment and included an exact endpoint boundary. Both the adjacent outside lateral coordinate and a just-outside endcap stayed unknown. On the generated map the second leg remembered `44:60:40` at 1.348 LY while the two endpoints were 2.003 and 2.856 LY away. Normal item loading is exercised again when 17 introduces the control.
- **Cancellation.** Canceling a build while ready restored 35 credits and released the yard. A separate command-center order kept its reservation. A balance of exactly 65 funded the 30-credit building and 35-credit ship; a shortfall of 0.00000000000000001 was rejected. Canceling the real 21.61088876773874-credit move restored all 75 available credits and left the ship at home. It could replan immediately. Requests to cancel after closure or recall after departure were rejected.
- **Populated upgrade.** The real 12a upgrade kept six previous ship rows, including a scout and transport in flight, existing movement and construction orders and the previously quoted scout and transport builds. Those builds settled at their original prices, and a later build produced a distinct colony ship. Repeated startup retained the stored types and IDs.

## 13 · Acceptance

Accepted eb5eb686. Independent clients distinguished ship ownership from planetary ownership after arrival and after backend restart. Both the 35-credit build and the full fractional movement cost returned on cancellation; the actual empty ship flew using the existing movement and survey rules. All four local criteria passed.

## 15 and 20 · Item identity and retry

Players must be able to distinguish individual units of the same material in the same pile or ship. Give each produced metal or alloy a stable match-scoped identity independent of unrelated hidden production. Preserve it through transfers, retries and reloads. Retrying one mine’s or refinery’s settlement must neither duplicate an item nor consume its deposit or inputs twice. An alloy’s four consumed components retain their source identities as inspectable history; they cease to be independent cargo or stockpile candidates.

## 14 · Independent claim review

I compared the resolver against independently ordered draws over 1,600 seeds and 3,200 contested planets. Reversing the submissions, participants and planets produced the same winners and the same next RNG state. Uncontested cases consumed no draw. The comparison excluded 9,600 ineligible submissions, including wrong-owner, moving, wrong-type, wrong-station, owned and missing targets. Each winner generated exactly one center on site zero and no credit charge.

In the four-player PostgreSQL verification, a forced settlement rollback preserved the original RNG. Retry consumed the same winning ship once. The target and neighboring planet retained deposits of 5 and 11. Current players saw the new owner and center. An out-of-range observer retained the older unowned observation, and a player without an observation saw neither ships nor center. Both orders of a claim/movement race and competing claims by the same owner respected the actor and target reservations. The new center first accepted construction on the following turn.

Review found a stale fleet selection after the selected colony ship was consumed. The corrected fleet selector uses a surviving owned ship when the old ID disappears. The station view also hides its Move link while that ship has a claim.

## 14 · Final independent clearance

Reviewed `8354e9c6e6419746b7c6c5ef30b5712d36284d78`. The five exact behavioral rows match their named tests. Seven API checks, nine resolver checks and three observed PostgreSQL contention schedules passed independently. The schedules now build and fly their claimant ships through normal game actions. Chromium confirmed that the consumed ship’s fleet URL selects the surviving transport and exposes its inspector and movement controls after refresh.

The eligibility report killed 15/15 mutants. The resolver report killed 88/90 with zero uncovered. The two survivors remove assertions that the selected group and winner exist. Every group comes from its own map keys, and the in-range draw always selects a member of that nonempty group. No open findings.

## 14 · Implementation and mutation evidence

- Commit `8354e9c6e6419746b7c6c5ef30b5712d36284d78` adds private, cancellable colony ship claims to the planet and fleet inspectors. The planning transaction locks the open turn for claim, movement and closure. The additive PostgreSQL migration limits claims to one per ship and one per owner and planet per turn. Owner-filtered reads preserve the privacy of rival plans.
- The shared resolver rechecks each claimant against the turn-start station, owner, ship type, planet ownership and movement orders. It visits target IDs in deterministic order and draws among sorted player IDs once per contested planet. A sole valid claimant uses no randomness. The worker atomically consumes each winning ship, changes the planet’s owner, places the central command center, saves final observations and advances the generator. It leaves deposit values and losing ships in place.
- The five exact entry-point requirements are CLAIM-0001, CLAIM-0002, TR-0009, TR-0010 and PVR-0016. Verification passed 69 shared tests, 105 backend integration tests, 25 PostgreSQL concurrency tests, 89 frontend browser and component tests, workspace typechecks, typed lint and the production frontend build. The contention tests launch and fly two colony ships through real turns before testing both claim/move schedules and two ships of one owner at the same planet.
- The official turn-resolution report killed 88 of 90 mutants and had zero uncovered mutants. Mutants 17 and 24 remove runtime assertions: iteration uses existing keys of nonempty groups, and the guarded single contender or bounded integer draw always yields a valid array entry. Removing either assertion cannot change a valid result. The separate shared eligibility run killed 15 of 15 mutants with zero uncovered. Local reports are `packages/shared/src/turn-resolution/.stryker/reports/14-turn-resolution.json` and `14-claim-eligibility.json` in that directory.

## 15 · Public Sun pile

With stockpiles now present, revise PVR-0012 in place: “When the Sun is viewed, its current resolved state, ships stationed there and single drop-off stockpile are public regardless of the player’s scan coverage. Private orders remain visible only to their owner.” The pile may be empty before the ordinary unload action arrives in 18. A colony’s two piles remain current-vision-only and their contents are never copied into planet observations.

## 14 · Independent claim contest acceptance

Verified `8354e9c6e6419746b7c6c5ef30b5712d36284d78` with PostgreSQL 18.4, the production worker and three authenticated Chromium players on an unmodified generated galaxy. The retained browser scenario and the independent departure/claim suite passed 12/12. Reopening both pending claims on a fresh backend and settling the contest passed 4/4. A further backend restart recovered the same center, paid building and surviving ship (4/4).

- **Eligibility and privacy.** Two participants bought colony ships and flew three turns to the same unowned, productive planet. Arrival left the planet unclaimed. The verified contest was at `44:09:50`, with 19 units of metal. The following turn, each owner could submit a private claim identifying their ship, target name and coordinate. The other claimant, although stationed there, saw only their own plan. The uninvolved third player saw Unknown. The real API rejected transports, scouts, a star station, an owned planet, a different target, a foreign ship, an arriving ship and a second claim by the same owner on the same planet.
- **Settlement and construction.** The winning `C-3-1-1` was consumed and `C-1-1-1` remained. The winner gained sole ownership and received one command center at site zero. No trade center, shipyard or transport was granted. The loser’s colony ship stayed at the planet and remained selectable. The target and a productive neighbor retained their deposits and production rates. Credits changed only by existing income. Only the winner could order construction on the next turn. A paid trade center then appeared on its chosen hex. The winner’s old fleet URL recovered the surviving transport, whose movement controls worked before and after reload.
- **Contests and visibility.** Eight real seed pairs with reversed submission order gave identical winners and next RNG states, and both players won across those seeds. Across 1,024 seeds and two target planets the three-way winner counts were 658, 694 and 696. The two-way counts were 1,008 and 1,040. Reordering claimants and targets preserved the outcomes. An observer outside current view retained its earlier unowned observation. Another observer with no prior sighting saw Unknown. A forced failure during observation persistence rolled back ownership, ship consumption, center placement, credits and RNG. An independent database counter recorded the failed attempt’s winner, and retry selected that same ship exactly once.
- **Cancellation.** While ready, an owner canceled their claim, retained the stationed ship and successfully submitted a movement order with it. Canceling that move freed it for a new claim. Real PostgreSQL lock schedules allowed only one action for that ship and one claim per owner per target, while allowing the same owner to claim two different planets with separate ships. A canceled, departed or wrong-type rival was excluded at settlement, leaving the sole claimant to win without advancing the RNG. Claim submission and cancellation that acquired the turn lock after the deadline were rejected.
- **Saved games.** An actual populated 13 upgrade preserved seven ships, outstanding orders and an unowned planet occupied by a colony ship. Settlement of an explicit subsequent claim retained its 17-unit deposit, and restart retained one center and the updated owner.

## 14 · Acceptance

Accepted 8354e9c6. Two players reached and claimed the same unowned planet through normal play. Only the winning ship was consumed, the 19-metal deposit stayed fixed, and the command center accepted paid construction on the next turn. The verifier compared 1,024 seeds, submission-order permutations and a failed settlement followed by retry.

## 15 · Mine setting visibility

The owner can inspect and change each mine’s future output destination. Other players in current vision may inspect the actual output in both piles when it is produced. Keep the owner’s selected setting out of other players’ current and remembered building data, since revealing it would disclose a choice about future production. The observer can still identify the mine and its occupied hex.

## 15 · Owner-only setting requirement

Add the following stable player-view requirement: “When a mine is visible or remembered by another player, that player can identify the mine and its site but cannot read its selected output setting. Only its owner can inspect or change that setting.”

## 16–20 · Individual item selection

Loading, unloading, release and refining all target exact items. When multiple items share a material and producer, the player must be able to distinguish them before submitting and see the same selection in the private preview. Use the item’s stable identity with readable production or source information as needed. Do not require players to infer which item was selected from row position alone. A refreshed or differently ordered pile must retain a pending selection by identity.

## 15 · Independent mine and stockpile review

I replayed eight turns on 384 generated multi-planet states. Across 21,504 planet checks, 10,325 individual metal items and 546 partial batches, the reduction in each deposit equaled its item count. Allocation followed ascending numeric hex order. Switching the output piles left prior items and IDs intact. Reordering mines or removing production on unrelated planets did not change a local item’s ID or history. Extraction consumed no RNG and awarded no credits. The dedicated mine sprite depicts a drill and ore bin.

The authenticated stockpile query uses the current owned planet IDs in the viewer’s scan plus the Sun. The separate mine output query filters by game and actual owner. Stored planet observations contain deposit values and public buildings only. Independent PostgreSQL checks confirmed that a flyby, stale view and unknown view returned no items or settings, and a stocked Sun was public for all four players. In forced rollbacks the same eleven item rows were reproduced, including their IDs. A real populated upgrade preserved pending construction and claim orders and produced on turn 9 after claiming on 7 and building on 8.

## 15 · Final independent clearance

Reviewed `cd26064b854dcb382f1abb449e3c9fb9a956d764`. All seven new rows and revised PVR-0012 match retained test names. I reran twelve resolver checks, ten mine and vision API checks, frontend and shared typechecks and the real PostgreSQL post-lock deadline test. The surface now identifies depleted mines as exhausted. The item history shows the origin name and coordinate, and the interactive surface permits changing an individual mine’s output.

The official report contains 119 kills, two timeouts and two equivalent survivors, with no uncovered mutants. The two timed-out mutations make the item loop nonterminating for a supported batch. The two survivors remove the previously verified existence assertions for a claim group and its selected winner. No open findings.

## 15 · Implementation and mutation evidence

- Commit `cd26064b854dcb382f1abb449e3c9fb9a956d764` adds a 15-credit mine with a dedicated drill sprite. Mines present at turn start extract against one finite planetary deposit in ascending permanent hex order. The last output setting saved before closure directs each new batch, and previous items stay in place.
- Metal IDs contain source planet, hex, production turn and local unit ordinal. Each unit has mass one and records its producer and source. The worker saves those items, reduces the deposit and updates planet observations in its existing settlement transaction. Newly constructed mines first extract on the next turn. Items first appear in planning after their production turn.
- Current visible colonies expose two inspectable piles with full unit identities and production history. The Sun exposes one public drop-off. The observation records contain planet facts and building identity/site only. Neither items nor output settings are copied into remembered facts. The owner-only output query is separate from current stockpile visibility.
- Eight exact requirement texts and matching tests cover construction/artwork, depletion, stable allocation, output changes, item creation, current inventory visibility, owner-only settings and the revised public Sun projection. Shared checks passed 72/72, backend integration 108/108, real PostgreSQL concurrency 26/26, and frontend render/interaction 91/91. Typechecks, typed lint and the frontend production build passed.
- The official turn-resolution mutation report at `packages/shared/src/turn-resolution/.stryker/reports/15-turn-resolution.json` has 119 killed, two timeouts, two equivalent survivors and zero uncovered mutants. The loop mutations 19 and 20 can run without a bound after reversing the loop condition or decrementing its counter. The two survivors 51 and 58 remove the inherited assertions on a guaranteed nonempty claim group and its bounded winner index. Every finite extraction change was detected.
- Orders that transfer or consume these exact units are checked when release, loading, unloading and refining become available. The Sun’s ordinary delivery action is due in 18.

## 15 · Independent metal extraction and stockpile acceptance

Verified `cd26064b854dcb382f1abb449e3c9fb9a956d764` against PostgreSQL and authenticated Chromium. The maintained mining, claim, construction, vision and flyby scenarios passed alongside a three-player walkthrough. The same match passed again across two backend restarts.

- **Construction and finite production.** The player found a world at 44:09:50 with a rate of two and 19 remaining, claimed it on turn 5, and used its command center to build a 15-credit mine on turn 6. Its first two units came from turn 7. A four-mine database fixture allocated its last eight units as 3, 3, 2 and 0 in ascending hex order. A separate arithmetic check matched actual extraction for 2,784 cases and 16,284 units.
- **Output controls.** Each mine started in private drop-off. The owner switched one to public pickup while ready and used the command center independently. Both choices survived restart. Switching back left the two existing pickup items in place. Three database lock schedules verified settings accepted before final readiness, rejected after closure, and rejected when a wait crossed the deadline.
- **Individual items and visibility.** The owner and a current visitor opened metals in both piles and identified each unit by ID, producer, production turn, origin and mass one. The visitor could see each mine and hex but could never read its selected output. The former visitor retained a deposit of nine and the mine sites after the actual deposit reached zero. Remembered, unknown and flyby-only data had no pile contents or history. A controlled transfer placed one real extracted unit at the Sun, where all three players could inspect it even when its origin was unknown. Production on turn N first appeared for planning on N+1. Release, loading, unloading and refining will verify exact-item permissions as those actions arrive in 16–20. Loaded ship cargo remains a separate visibility check.
- **Exhaustion and saved games.** The original 19 units became 19 distinct metal items. A further turn and another restart preserved every ID, both occupied mine hexes and a zero deposit. Actual mines on a home, a second home-system planet and Earth yielded zero. Two failed commits produced the same eleven attempted item rows and rolled back the entire turn. Removing hidden rival production before retry retained the same nine local rows. A populated upgrade retained seven ships, outstanding construction and a claim. The worker claimed on turn 7, built a mine on 8 and extracted three on 9. Repeating startup preserved those rows.

## 15 · Acceptance

Accepted cd26064b. The team checked that 19 available metal became exactly 19 individual items and the exhausted mines retained their sites. Repeated failed settlements produced identical IDs, and a hidden rival mine did not affect local item identity. The current/flyby visibility checks from 10–11 passed with real inventory; real Sun unloading follows in 18.

## 16 · Draft selection and reload

The persisted requirement is for a submitted release and its private preview. An unsubmitted checkbox selection should stay attached to the same eligible item IDs when the pile updates or reorders within the open view. A fresh page may clear that unsubmitted selection. The earlier assignment’s reload wording applies to submitted plans. This keeps the browser behavior consistent with the other order controls and avoids introducing tab storage merely to hold a draft.

## 16 · Independent release review

I checked 168,480 combinations of source colony, owner, prior commitments, production turn, pile and individual selections. No invalid item, including a duplicate or a bad member of an otherwise valid selection, produced an eligible release. I replayed 512 mixed mining/release states with 37,892 items and 12,768 selections. Reordering inputs preserved the exact set of 6,874 released IDs. New metal could not enter the same turn’s release, and already released units could not be moved to pickup again. Release changed no credits or RNG state.

The authenticated player read filters submitted release orders by game, turn and requester. The worker changes only the pile on each selected existing item row, preserving ID, source, production turn and producer. In real PostgreSQL, rollback restored five moved rows and retry moved the same five once. Overlapping orders, cancellation, final readiness and the deadline were exercised under observed locks. The populated upgrade preserved older metals, ships and pending operations. The same item ID in another match stayed in place.

## Draft PR · Text audit

A read of the existing draft PR text found a linking keyword in the phrase describing how the orchestrator answers product questions. It had no live issue link or ticket reference. Make a one-word wording correction, keep the draft open and preserve the rest of the author’s description. The current session’s turn metadata verifies the existing first-line Codex disclaimer. This audit uses only pull-request metadata.

## 17 · Loading across eligible piles

A colony owner’s stationed ship can select items from both local piles in a single load, up to its free capacity. A visitor’s ship can select only from pickup. This follows the one-action load of the exact eligible items and avoids requiring a second turn solely because two owner-accessible items are in different piles. Reject an over-capacity or otherwise invalid plan without reserving a subset. At settlement a properly submitted plan may still collect a subset if another player wins a contested item.

## 16 · Implementation and mutation evidence

Commit `3d2283e1` adds private release orders and unique turn-scoped item commitments. Submission validates the whole selection after acquiring the open-turn lock. Settlement changes the selected rows’ pile in the existing worker transaction and clears the order. The items retain their IDs and complete producer histories. The owner can cancel one of several releases while ready. The colony UI preserves a checked item across reordered reads and removes its check if another tab commits it. Reload restores submitted previews.

All five exact behaviors have named tests. The shared suite passed 73/73, API and worker integration passed 112/112, real PostgreSQL concurrency passed 27/27 and frontend component/render tests passed 93/93. Workspace types, changed-file typed lint and the frontend production build passed. The maintained mine browser scenario now plays through two independent releases, reload, cancellation and selective settlement.

The [official turn report](../../../packages/shared/src/turn-resolution/.stryker/reports/16-turn-resolution.json) recorded 126 killed, one timeout, two equivalent survivors and zero uncovered or errors. The timeout reverses the existing mine unit loop. Both survivors remove assertions on a group obtained from its own map keys or a winner selected from that nonempty group. The [release eligibility report](../../../packages/shared/src/turn-resolution/.stryker/reports/16-release-eligibility.json) killed all 33 mutants. Production and release use the turn-start inventory. Increment 17 checks actual pickup loading on the first eligible turn.

## 16 · Final independent clearance

Reviewed `3d2283e1df1ac444e8904b257337ab442192e1d7`. The five approved requirements match their named tests. I reran the four release API checks, thirteen resolver checks, the real PostgreSQL overlap test and all 93 frontend render and interaction checks. A checkbox now keeps its identity across reordered rows and stays unchecked if another tab reserves its item and later releases that reservation. Three authenticated clients verified persisted previews and visitor visibility. A metal made by a different producer retained its complete history when the colony owner released it.

The focused eligibility report killed 33/33 mutants. The turn-resolution report recorded 126 kills, one nonterminating mining loop timeout and the two previously verified equivalent claim assertions. Both reports had zero uncovered mutants. No open findings.

## 18 · Destination selection

One unload order names one destination pile and any eligible subset of the items aboard the selected ship. Default a colony unload to drop-off, give the owner pickup as the alternative, and show only drop-off for visitors and at the Sun. A player can leave other items aboard for a later turn. The private preview must make the chosen pile and retained cargo clear.

## 16 · Independent stockpile release acceptance

Verified `3d2283e1df1ac444e8904b257337ab442192e1d7` in three authenticated Chromium sessions and disposable PostgreSQL databases. The maintained mining, vision and flyby scenarios and the fresh three-player release walkthrough passed. The same saved match passed settlement and competing-tab checks after a backend restart. Both Playwright runs exited successfully (8/8 and 4/4, including authentication).

- **Selection and authority.** The owner used the Release items checkboxes on colony 44:09:50 to choose among six real metals from the same producer. A reordered inventory response retained the unsent selection by ID. The owner’s saved preview named the colony, both piles and each unit. The API rejected duplicate IDs, overlapping orders, wrong colonies, visitors, pickup items, nonexistent IDs and current-turn production. The owner could set mine output and build with the command center while releasing items. Release added no charge or reservation to the credit balance.
- **Settlement and contributors.** Three of the six original units entered pickup and the other three stayed in drop-off. Two separate freshly mined units entered pickup directly. Producer, turn, origin, mass and ID matched before and after settlement. A two-owner database case included a guest-produced metal in the colony owner’s selection. A forced commit failure rolled back five observed pile changes and retained all plans. Retry moved those same five once. A populated upgrade retained four metals, seven ships and pending claim, construction, shipbuilding and movement orders. An identically named item in another match stayed in place.
- **Privacy and vision.** The current visitor could inspect actual units and histories in both piles throughout planning. Only the owner received pending IDs or release controls. The former visitor retained the surveyed mine and deposit after leaving, with no item IDs or stockpile history. An unknown viewer and a flyby-only viewer also received no inventory. Release moved each chosen item once. Actual visitor loading at N+1 follows in increment 17.
- **Cancellation and closure.** While ready, the owner canceled one release, kept the disjoint release, and reused a freed unit in a new selection. Both submitted plans survived reload and backend restart. A second owner tab committed then freed an item selected in the first tab. Refresh removed its stale check. Seven PostgreSQL lock schedules covered overlap, cancellation and final readiness in either order, and queued submit/cancel crossing the deadline. Three stale two-item orders failed whole at settlement while a fourth valid order resolved. An independent eligibility comparison covered 10,368 cases.

## 16 · Acceptance

Accepted 3d2283e1. The submitted selection survived restart and cancellation released only its own items. The visitor could inspect resolved items without seeing intended transfers, and lost access to the inventory after leaving coverage. The owner's release spent neither credits nor an actor action.

## 17 · Implementation and mutation evidence

Commit `e6b5fe71` adds one private load action per stationed ship. The owner can mix its colony’s drop-off and pickup items in that action. Visitors can request pickup only. Load, release, claim, movement and closure serialize under the same open-turn lock. A canceled load frees the ship, slots and item requests. Visible resolved cargo carries the original item identities, producers, source sites and production turns. Inspectors and both travel entry points use the mass of the resolved manifest. Migration 0027 adds ship cargo as an exclusive item location and leaves existing pile rows in place.

The resolver checks the turn-start ship, capacity, colony owner, item, and source pile. For a contested item it draws from the eligible ships sorted by ID, in stable item-ID order. Single eligible requests consume no draw. The worker moves only awarded items and cleans up the orders in its existing settlement transaction. Produced and released units become loadable in the following turn. Increment 18 checks the corresponding first-eligible-turn behavior for actual unloads.

All six assigned behaviors have named tests. The shared suite passed 75/75, backend integration 117/117, PostgreSQL concurrency 29/29 and frontend render/interaction checks 94/94. Workspace types, changed-file typed lint and the production build passed. The maintained mine browser scenario now loads a released unit and an unreleased unit in one transport action, cancels and replans, then checks speed and the reloaded manifest.

The [official turn-resolution report](../../../packages/shared/src/turn-resolution/.stryker/reports/17-turn-resolution.json) recorded 191 killed, two detected timeouts, five equivalent survivors, and zero uncovered or errors. The timeouts change termination of the mine’s unit loop. Three cargo survivors delete assertions that the iterated request group exists, an eligible winner exists after the nonempty check, and an eligible ship has a remaining-slot entry. The two inherited claim survivors remove the corresponding group and winner assertions. The [load eligibility report](../../../packages/shared/src/turn-resolution/.stryker/reports/17-load-eligibility.json) killed all 70 mutants.

## 17 · Independent cargo review

Reviewed `e6b5fe71307aa1151f9e02ab7983929916f7ab35` against the five local acceptance criteria and all six exact requirements. The owner can combine both piles at one colony. Visitors can select only pickup items. Planning checks ownership, station, free slots, competing actions and same-player commitments after acquiring the turn lock. A canceled or uncontested request uses no random draw. The resolver checks the previous station and inventory before allocating each contested item. The worker changes the location of the awarded item rows, preserving identity, producer and source. Ship manifests use current sight, including the public Sun. Opposing plans and travel destinations stay private. Remembered and flyby-only observations contain no cargo.

Across 2,560 seeds, the independent allocation checks replayed 5,096 contested draws and 4,134 uncontested awards, including reordered ship and item inputs, partial wins, cancellations, occupied ships and groups of 2–16 players. Winners and carried generator state matched. The selection check covered 138,240 combinations. Both retained test findings were corrected. The worker test now checks each awarded ID is absent from both piles. The shared resolver has an exact TR-0016 property for the mass-one metal on both ship types. All 15 turn tests, five cargo API integration tests and 94 frontend component and render tests passed.

The official mutation report recorded 191 kills, two mining-loop timeouts and five equivalent assertion removals, with zero uncovered. The assertions cover groups reached through their own map keys, winners taken from nonempty groups, and slots for ships already in the capacity map. The focused eligibility report killed all 70. Independent PostgreSQL verification covered both lock orders for release and movement, cutoff under contention, repeatable winners after rollback, and preservation of the populated prior schema including an existing Sun item. Four actual departures and current/flyby reads confirmed that resolved cargo changes the route and survey distance and disappears from a foreign viewer after the ship leaves range. No open review findings.

## 17 · Independent loading and loaded travel acceptance

Verified `e6b5fe71307aa1151f9e02ab7983929916f7ab35` with the real turn worker, PostgreSQL and Chromium. Three players produced metal on 44:09:50 and four ships planned loads. The maintained mining, scout and flyby scenarios passed alongside the fresh player tasks. A backend restart and fresh sessions retained the pending plans. The two final browser runs exited successfully (8/8 and 5/5, including authentication).

- **Eligible items and private preview.** The colony owner combined drop-off and pickup in a single transport order. A visitor could select only pickup. The ship inspector identified each unit, its source pile and the projected slots. Physical inventory and credits stayed fixed during planning. The two owners saw only their own orders. A visitor that arrived on the same turn a metal was released could first load it on the next turn. The Sun allowed inspection of a loaded ship and its public drop-off, and accepted no load from either account.
- **Slots and identity.** The worker preserved each metal’s ID, mass, producer, production turn and source when moving it from the pile into exactly one ship. It rejected five items for an empty transport, extra items for a full transport or scout, and any item for a colony ship. Reducing available capacity before settlement limited actual awards. A populated upgrade preserved seven ships, five old units including a Sun metal, and pending release, claim, building, shipbuilding and movement orders. The old release resolved on turn 7 and the same item loaded on turn 8. Repeat startup preserved its history and the same-ID metal in another match.
- **Mass, travel and scan.** In ordinary play a scout and a transport each loaded one real mass-one metal. Both moved 3.577709 LY on their first leg. The scout lost 55.28% of its empty speed of 8 and the transport lost 10.56% of its empty speed of 4. Four equivalent PostgreSQL boards compared the same exact item ID on the same 24-LY route. Empty journeys took 3 and 6 turns respectively. Each loaded preview and actual flight required 7. Two survey targets changed from current or remembered to unknown on the shorter loaded segments. Canceling the scout’s plan left its cargo empty.
- **Contests and visibility.** Eight seed pairs with reversed player submission and item ordering produced the same awards and next RNG state. Each of three contested items used exactly one draw. The 24 distinct draws awarded 12 items to each player. Uncontested units stayed with their requesting ships. A forced commit failure rolled back five observed awards, credit balances and RNG. Retry awarded each unit to the same ship once. Current observers could open both the stationed and underway cargo manifests. On losing coverage, both ship and contents disappeared. A loaded scout’s flyby saved a planet observation without the passing foreign ship or its cargo. Controlled ship placement exercised a loaded ship at the public Sun without disclosing its earlier route.
- **Cancellation and closure.** While ready, a player canceled a load, used the freed ship’s movement controls and replanned. Removing a competing request left the visitor’s order eligible without spending an RNG draw. Eight real lock schedules verified load against release and movement in both orders, cancellation against final readiness in both orders, and submit/cancel requests whose wait crossed the deadline. Actual unloading and the resulting speed recovery follow in 18. Transport credit histories and real alloy/refinery conflicts follow as those mechanics become available.

## 17 · Acceptance

Accepted e6b5fe71. Real mass-one loads reduced scout and transport speeds by 55.28% and 10.56%, changing actual survey outcomes. A visitor could load newly released items on the next turn. The verifier exercised hidden cargo after losing coverage, partial contested pickups, real locks and identical replay of five rolled-back awards.

## 18 and 21–24 · Pre-delivery fixture inventory

The populated upgrade retained an item manually placed at the Sun before ordinary unloading existed. Its delivery turn and delivering owner are unknown. Preserve that inspectable historical item without creating a fictitious delivery or naming a contributor for transport. For backfills, count actual settled Sun deliveries identified by the recorded delivery facts. A successful ordinary unload always records those facts. The zero-distance fallback applies to recorded deliveries with a known delivering owner. This reconciles the permanent public inventory with the requirement to award points only on actual delivery.

## 18 · Existing rollback fixture

The full integration sweep exposed a worker-retry test whose random home could lack its intended free construction site. It also checked the starting shipyard’s site instead of the site selected for a trade center. Use a deterministic seed with an eligible free site, assert its initial vacancy, and assert the intended trade center at the submitted site after retry. This correction preserves a meaningful rollback test and avoids attributing a seeded setup failure to unloading.

## 18 · Implementation and mutation evidence

Commit `c90498d3` adds a private unload plan for one stationed ship, one receiving pile and exact cargo identities. The preview lists the selected items and the items remaining aboard. Colony owners can choose pickup or the default drop-off. Visiting ships can use drop-off. The Sun uses the same action with a public drop-off. Canceling while ready clears the reservation and retains the cargo and speed. Settlement moves the original item rows and records the turn and delivering player on a real Sun delivery. Historical Sun fixtures keep unknown delivery facts. Planet piles and foreign cargo remain subject to current vision.

The shared suite passed 76/76, backend integration 121/121, real PostgreSQL concurrency 31/31 and frontend render/interaction checks 95/95. All five assigned requirements have named tests. Workspace types, changed-file typed lint and the production build passed. The maintained mine scenario now distinguishes the retained item, verifies both colony pile choices and checks partial and full speed recovery after settlement. A free visitor’s ship could target an incoming pickup only after the unloading turn. The full integration run exposed a random-home retry fixture that could select a full home and assert against the starting shipyard. The corrected fixture verifies vacancy on seed 1234 and the actual trade center at the submitted fourth hex. Its worker suite passed 11/11.

The [official turn-resolution report](../../../packages/shared/src/turn-resolution/.stryker/reports/18-turn-resolution.json) recorded 202 killed, one timeout, five equivalent survivors and zero uncovered or errors. The timeout reverses the existing mine unit loop. Three survivors remove assertions on a known load request group, its valid winner or that winner’s remaining-slot entry. Two remove equivalent group and winner assertions from contested claims. The [unload eligibility report](../../../packages/shared/src/turn-resolution/.stryker/reports/18-unload-eligibility.json) killed all 61 mutants.

## 18 · Independent unload review

Reviewed `c90498d3f4eb530977e52145294a434a547aace1` against all five local criteria and all five exact requirement and test names. The colony, Sun and fleet controls use the same unload action. The private preview identifies the selected ship, destination, one pile, selected IDs and retained cargo. After acquiring the open-turn lock, the API checks the ship owner, station, cargo and its other actions. Settlement rechecks the turn-start inventory and updates only the selected rows of that ship in that match. A successful Sun unload records its turn and the delivering owner on each item. Existing Sun fixture items retain their known history. Cancellation leaves cargo, speed and the Sun pile unchanged.

Across 3,600 destination cases and 86,400 item selections, an independent oracle matched ownership, station, allowed piles, distinct items and absent ships. In 1,024 generated turns, 2,048 replays agreed on 2,074 valid plans transferring 3,023 items. These included 587 partial unloads and 588 Sun deliveries. The checks compared actual retained masses and next-trip speeds and verified next-turn eligibility in 1,486 colony cases. The retained HTTP test now separates item eligibility from actor availability by having a second ship request the incoming item on both turns. The maintained browser step checks the named remaining-cargo heading and exact retained item separately. The worker retry regression uses seed 1234, verifies the required area and initial vacancy at site 3, and checks exactly one trade center at that site after retry. The corrected retry test, 16 turn tests, four unload integration tests, two PostgreSQL contention tests and 95 frontend component and render tests passed.

The official mutation report has 202 kills, one timeout from the reversed mining loop and five equivalent inherited assertion removals. Those assertions concern map entries taken from their own keys, valid random indices and remaining capacity already established for eligible ships. No mutants lacked coverage. The unload eligibility report killed all 61, including the ownership, ship identity and Sun station cases added during review. Independent PostgreSQL verification observed the original producer and a distinct Sun deliverer, identical item writes after rollback and retry, and unchanged historical Sun facts after upgrading the populated prior schema. No open review findings.

## 18 · Independent colony unloading and Sun delivery acceptance

Verified `c90498d3f4eb530977e52145294a434a547aace1` with three authenticated Chromium clients and the PostgreSQL turn worker. Four ships collected metal from a working mine and flew to a colony. Three then carried return cargo or a retained item to the Sun. The maintained mining and scout browser scenarios passed, including the checks for which items remain aboard. After correcting a response-reader race in the temporary walkthrough, the final runs exited successfully with 5/5, 5/5 and 6/6 scenarios, including authentication.

- **Colony unloading.** On turn 16 a visiting transport selected a single metal for the receiving colony’s drop-off. The colony owner used one ship to unload to pickup and another to unload to drop-off. The previews named the ship, colony, chosen pile, exact selected units and retained cargo. A checked item stayed selected when its hold was returned in reverse order. Other players saw only resolved cargo and piles. The API rejected duplicate IDs, empty selections, foreign cargo, an in-flight ship and invalid destinations, including an unowned planet and an ordinary star.
- **Permanent Sun deliveries.** The same controls at the Sun offered one public drop-off. Four metals remained individually inspectable after departure and backend restart. Two players whose ships and colonies were all outside normal scan range read the same records. Each genuine delivery recorded its turn and the owner of the delivering ship, and preserved its original producer. Bob’s delivery of Alice’s metal displayed both aliases. Attempts to load a Sun item or deliver it a second time were rejected.
- **Cargo mass.** Canceling a partial unload kept the transport at 3.27 LY per turn. Removing one of two metals raised it to 3.58. Another transport rose from 3.02 to 3.27 after removing one of three. Emptying the scout and transport restored 8 and 4 LY per turn respectively. Both next movement previews used the restored speed, and the ships departed with their resolved holds.
- **Identity and timing.** The visitor unloaded on 16, loaded one returned metal from pickup on 17 and departed on 18. An owner loaded from drop-off on 17. The worker rejected incoming items as load or release targets before the unload resolved. Individual IDs and production histories matched across holds and piles. A former visitor retained the surveyed colony without stockpile contents, and a third player’s unknown colony revealed no inventory.
- **Cancellation, closure and recovery.** A canceled colony unload freed the ship for movement and replanning. A canceled Sun delivery closed an otherwise idle turn with zero Sun items and zero delivery records. Eight database lock schedules checked unload against load, movement, final readiness and deadline expiry. Five stale-input cases rechecked ship location, pile rights and all selected items at settlement. Four Sun writes were observed before a forced commit failure. Retry reproduced each complete row once. A populated upgrade preserved six old items, seven ships and earlier orders. An old Sun item retained its original history and had no invented delivery fields. Actual swarm progress and contribution points follow in 21–24.

## 18 · Acceptance

Accepted c90498d3. Across normal player actions, Bob delivered Alice's item to the Sun. Two out-of-range players inspected the same four permanent delivery records. A canceled Sun order created no material or delivery record. The corrected temporary browser reader completed its final reruns. Delivery scoring is now anchored to a verified action for 21–24.

## 20 · Extending the existing history view

Revise PVR-0020 to: “When a player can inspect an item under the vision rules, they can inspect its own successive haulers and distances, the producer of a metal, or the refinery owner and four source metals of an alloy. Transferring the item between ship and pile preserves its identity and full history.” A visible alloy also exposes the producer and preserved haul history of each component. Previously observed planets continue to carry no remembered inventory.

## 19 · Implementation and mutation evidence

Commit `72e62925ad7009161b294db45117600ec430600e` records each positive distance between the ship's actual segment endpoints for every item aboard at turn start. The item, game and resolved turn form the ledger key. The carrier's owner and distance commit with the ship's movement. Transfers preserve the item row and its complete chronological history. Migration 0029 starts pre-existing items with no recorded legs. The API reads history for the items in current sight or at the public Sun. The same item detail is available in the fleet manifest, station inspector and either colony pile.

Two seeded resolver properties cover loaded departures, intermediate and clamped final legs, repeated outbound and return trips, two independently owned ships, reversed manifests, tiny positive distances and zero physical movement. The authenticated two-carrier test uses actual mining, loading, flying, unloading and handoff before inspecting the metal at the Sun. The maintained browser flow reloads the ship after a local flight and checks the exact turn, carrier and 0.000474375222293518 LY. The first long integration fixture exceeded its 15-second limit under simultaneous package checks. The retained fixture uses a real neighboring star for the out-and-back leg. All 122 backend integration, 31 PostgreSQL concurrency, 78 shared and 95 frontend tests passed, together with workspace types, changed-source type-aware lint and the production frontend build.

The official turn-resolution mutation run reported 212 kills, one timeout, five equivalent survivors, zero uncovered and zero errors. Reversing the mining loop increment causes the timeout. The five survivors remove definedness checks for a group retrieved from its own keys, an eligible contender or a previously established ship capacity. All changed hauling logic was covered and killed. Local report: `packages/shared/src/turn-resolution/.stryker/reports/19-turn-resolution.json`.

For 20, freeze or retain both source item histories before retiring their locations or deleting any source row. Its new alloy identity starts with no haul legs and accrues only its own subsequent travel. For 23, aggregate the credited legs for each delivered identity and its preserved source histories according to the scoring rules. No pre-upgrade distances can be reconstructed from a station or an old delivery.

## 19 · Independent hauling review

Reviewed `72e62925ad7009161b294db45117600ec430600e` against the three local acceptance criteria and the exact TR-0018, TR-0019 and PVR-0020 test names. The worker reads each departing or underway ship’s turn-start cargo. Resolution appends its positive endpoint-to-endpoint LY to every one of those item IDs with the ship owner. Each match, item and turn permits one leg. Movement, legs and turn completion commit together. History reads are scoped to the match and already visible items, ordered by turn. Both the public Sun pile and current foreign cargo show the item’s history. Observation memory contains no item histories. The new table starts empty for pre-existing items and shipments. Recording by physical item ID leaves a future alloy its own history. Its four source metals’ histories must be retained when refinement retires them as independent items.

Across 640 five-trip itineraries, the independent check compared 55,648 per-item distances over 18,760 settlements and reran all of them with reversed manifests. It covered 2,936 clamped arrivals, 640 tiny trips, return journeys, changes of hauler, stationary turns and 107 partial journeys starting after their first turn. The largest difference from the independent distance calculation was below 0.000000000000009 LY. PostgreSQL verification confirmed that a pre-upgrade journey with two completed segments acquired only its remaining 2.844582472-LY leg. A four-item failed save rolled back, then the retry reproduced each leg once. A Sun delivery retained the sequence A/A/A/B/B/B/A while the three items left behind accrued no more distance.

The corrected shared property verifies the other ship’s item ID, owner and distance under both orderings. The maintained browser scenario asserts the hauler, turn and 0.000474375222293518 LY on the seeded route. All 18 shared turn tests, the hauling HTTP/worker integration case and all 95 frontend component and render tests passed. The official mutation run killed 212 mutants. Five inherited assertion removals are equivalent, covering known map entries, winners from nonempty groups and established ship capacity. One reversed mining loop timed out. No hauling mutants survived and none lacked coverage. No open review findings.

## 19 · Independent hauling history acceptance

Verified `72e62925ad7009161b294db45117600ec430600e` with the real turn worker, PostgreSQL and three authenticated Chromium sessions. The maintained short-flight scenario also displayed the carrier’s alias and exactly 0.000474375222293518 LY for turn 13 after reload. The three final Playwright runs exited successfully with 7/7, 4/4 and 5/5 scenarios, including authentication.

- **Actual travel.** Four individually mined metals sharing one transport each recorded 1 LY on each of three outward and return legs. A planned move, its cancellation, an idle turn, loading, release and unloading added zero legs. After the shipment split, one metal followed a second carrier for two 3.577709-LY segments and a final 2.844582-LY segment, then its first carrier again for 0.005 LY from Earth to the Sun. Its ordered history totaled 13.005 LY. The three remaining metals each totaled 4 LY. A forced commit failure rolled back four observed leg inserts, movement, credits and RNG. Retry reproduced each row exactly once.
- **Player inspection and vision.** In ordinary play Alice’s four metals made three 9.374013-LY traversals. The manifest, private drop-off and public pickup showed the same 12 first-carrier turns, names and distances. Bob collected one metal and carried it another 12.421050 LY to the Sun. All three players could reopen its producer, both haulers and the preserved history after restart. A third player flew into range of the other three metals, inspected their individual manifests, then lost all three IDs and the ship on departure. A separate ship flyby saved only the planet observation.
- **Individual attribution and old games.** A metal with two previous 1-LY legs and a fresh metal shared the same next diagonal 1-LY leg. Their separate totals were 3 and 1. Three matches reused the same item ID with different traveled distances and returned only their own records. The populated 18 upgrade retained eight items, seven ships, delivery metadata and pending load/unload orders. It created no historical legs. A pre-upgrade ship already two segments into its journey added only its remaining 2.844582 LY, once across repeated startup. Actual alloy travel and frozen component histories follow in 20. The transport contribution multiplier follows in 23.

## 19 · Acceptance

Accepted 72e62925. A four-metal shipment recorded actual distance once on each unit. One item's A→B→A history reached 13.005 LY while its former hold-mates retained 4 LY. The verifier checked all public and private inspection surfaces, atomic retries and history continuity on a populated upgrade.

## 20 · Implementation and mutation evidence

Commit `45f361e51f66315c064a62a367a35bf4832276a2` adds the 25-credit refinery, dedicated furnace artwork and one optional private order per turn-start refinery. The open-turn lock covers exact input selection, competing release and load requests, per-refinery capacity and cancellation. The worker freezes the four selected source records before consuming those metals in the same transaction. The alloy has a deterministic identity derived from its colony, site and turn, one unit of mass and an initially empty hauling ledger. Current cargo, both colony piles and the Sun expose its refinery owner, the producer and history of each of the four distinct source metals. The migration adds a component column, order table and enum members while preserving existing metals, deliveries and haul rows.

Seeded properties verify independent refineries, disjoint source sets, retry identity, unrelated production, ineligible inputs, exact membership, per-carrier records and subsequent hauling on the alloy alone. The maintained HTTP/worker test releases one input to a visitor, hauls that metal out and back, unloads it, refines it with three others and flies the resulting alloy on the owner’s ship. A fresh foreign manifest read matches all four original records and both earlier haul legs. The consumed metal IDs fail later load and release requests. A genuine PostgreSQL row wait proves that a release blocked behind a refinery reservation rechecks the commitment. Supplemental verification produced a real alloy with metals from different producers and exercised the provenance at delivery.

All 80 shared, 126 API/worker integration, 32 PostgreSQL concurrency and 95 frontend component tests passed. Workspace types, changed-source type-aware lint and the production frontend build passed. The dedicated refinery browser case verifies the paid placement, artwork, persistence and idle turn. The maintained mine-to-refinery case verifies default output, cancellation, reselecting four metals, persisted private preview and finished pickup alloy. Its fifteen turns took 35.7 seconds in the parallel browser run. That case now has a local 90-second timeout. The multi-journey PVR regression has a local 45-second limit after exceeding 15 seconds under concurrent package checks.

Official turn-resolution mutation produced 247 kills, two timeouts, seven equivalent survivors, zero uncovered and zero errors. The two mining-loop changes can run indefinitely at zero remaining metal or when decrementing the unit. Five inherited survivors remove definedness checks after map membership, capacity or winner selection is known. The two refinery survivors remove or bypass the metal type filter during component projection, after validation has already required every selected ID to be a metal. The subsequent exact-ID filter excludes unrelated inputs. Supplemental refinery eligibility killed 27 of 28. Removing the optional item lookup is equivalent because drop-off validation already establishes that every selected ID exists. Local reports are `packages/shared/src/turn-resolution/.stryker/reports/20-turn-resolution.json` and `20-refine-eligibility.json`. The delivered identity and its independent source and hauling records are ready for the later progress and scoring rules.

## 20 · Independent refinery review

Reviewed `45f361e51f66315c064a62a367a35bf4832276a2` against the six local acceptance criteria, seven new requirements and revised PVR-0020. The 25-credit refinery uses the existing construction action, has its own twin-furnace sprite and retains its site. The owner chooses four distinct metals already in that planet’s drop-off. The turn lock serializes releases, loads, refinements and closure. A canceled order frees its refinery and exactly its four inputs. The worker validates the closed turn’s inventory, snapshots the selected metals and their actual hauling legs, deletes their independent item rows and creates one mass-one alloy. The alloy’s identity depends on the planet, refinery site and turn. Its own travel updates only its own history. Current authorized item views expose the refiner and four component producers and histories, including at the Sun. No alloy inventory is copied to observation memory.

Independent checks covered 57,884 actor and selection cases. Across 1,024 generated turns with 10,598 refinery candidates, settlement created 4,916 alloys from exactly 19,664 selected metals, leaving 33,326 other inputs intact. Each accepted batch contained two distinct producers and preserved its individual histories. Reversed input and refinery order produced the same outputs. A later two-LY trip for each alloy recorded one leg on its own ID. PostgreSQL verification included nine lock schedules, two disjoint batches from two actual producers, a four-player handoff to the Sun, and complete rollback and retry. A populated upgrade kept 12 existing items, six prior haul rows, seven ships and existing plans. The old underway shipment recorded its remaining segment once.

The corrected retained tests include a standalone SURF-0006 gameplay scenario, the absent-refinery case and a real worker handoff. The latter checks a nonempty source history again after the alloy travels and rejects release and load requests targeting a consumed source ID. All 20 shared turn tests, four refinery API tests, the real PostgreSQL contention regression and 95 browser component and render tests passed. The official mutation run killed 247 mutants, with two reversed mining-loop timeouts and seven equivalent survivors. Two remove a redundant metal filter after validation and selected-ID filtering. Five remove inherited assertions on known map entries, eligible winners and capacity. The focused eligibility run killed 27 of 28. Its sole survivor removes an optional lookup after all four IDs were verified present. Neither report had uncovered mutants. No open review findings.

## 20 · Independent refinery acceptance

Verified `45f361e51f66315c064a62a367a35bf4832276a2` against all six criteria. Ten Chromium scenarios passed on the committed game, including both maintained player scenarios and a fresh three-player match. Four scenarios passed after a separate service restart. A database read identified a productive second colony for the browser fixture. Players took every mining, hauling, construction, refinement and delivery action through the normal controls.

- **Construction and idle behavior.** Each command-center build charged 25 credits. The two refineries had matching dedicated art, distinct from the mine and command center. A completed refinery remained idle while the second was being built. Each accepted one owner order per turn.
- **Selection and private preview.** Four exact metal IDs from local drop-off, the refinery hex and the selected output pile survived reload and service restart. Private drop-off was the default and public pickup was selectable. Three checked inputs retained their identities after a controlled reversal of a refreshed pile. Visitors saw only resolved stock.
- **Reservations and independent batches.** Two refineries processed eight disjoint inputs from two producers in the same turn. Nine real PostgreSQL lock schedules covered release and load against refining in both orders, competing refineries, cancellation against final readiness and requests queued through the deadline. A contested order preserved the first valid selection.
- **Cancellation, consumption and timing.** While ready, the owner canceled one plan, reused a released input in another action and restored the batch without changing the second plan. Mined and unloaded metal first qualified on N+1. Pickup, foreign sources, duplicate IDs, retired inputs and an alloy among three otherwise valid metals were rejected. Successful settlement replaced the selected eight metals with two alloys and charged no refinement fee. A failed commit restored all originals, histories, plans, credit and RNG. A retry produced the same two complete output rows once. An unrelated hidden batch and reversed input order left the known alloy unchanged.
- **Inspection and vision.** The owner and two current visitors inspected the refinery owner, both producers and the per-turn travel history of each of the four source IDs in both piles. A visitor leaving scan range lost the local pile and item IDs. A segment-only flyby retained the planet observation and none of the local stock. A populated upgrade preserved twelve old items, seven ships, six pre-existing hauling records, prior orders and an earlier delivery. Four inherited histories of 1, 2, 3 and 4 LY each survived subsequent refinement.
- **Travel and delivery.** In game 300, Charlie loaded one mass-one alloy, carried it 7.2594233152744705 LY and delivered it at the Sun on turn 22. The two Alice components each retained 0.0015812507409847076 LY and the two Bob components each retained 9.933589852544447 LY. All three players inspected the delivery again after restart. The alloy left in private drop-off accrued zero LY. In a separate four-player match, A hauled each of four components exactly 1 LY, C refined, and B carried the alloy 2 LY and delivered it. The saved game and local records support the later scoring checks. Actual scoring follows in 21–24. [Local public delivery and calibration records](../../../.cache/acceptance/refinery-deliveries.json)

## 20 · Acceptance

Accepted `45f361e51f66315c064a62a367a35bf4832276a2` after independent reviewer clearance and verification of all six criteria. Restarted game 300 retained both producers and all four source histories after the turn-22 alloy delivery. PostgreSQL contention, rollback and retry preserved exact input membership. Official mutation results recorded above include seven equivalent survivors and zero uncovered. The separate four-player calibration is retained for scoring verification.

## 21 · Swarm progress uses settled delivery records

The Sun already retains one permanent row per delivered item. Store the fixed target at match start and backfill existing started games from their participants. Derive public progress from the same permanently recorded deliveries used for inspection. This counts ordinary unloads atomically, includes every item in an overshoot and permits exact rereads and retries without reconciling a second counter. Reuse the same calculation for the end-of-turn decision in 25. Verification will compare the public value with actual deliveries before and after restart.

## 21 · Matches generated before Sol

Existing pre-Sol games retain their original geography under the galaxy compatibility decision. Their Dyson swarm control opens a public progress panel on the galaxy view. In games that contain Sol the same control opens the Sun. An absent station remains unavailable for delivery. This keeps progress discoverable on both generations of the map and avoids changing persisted geography.

## 21 · Wording for historical maps without a Sun

The verifier opened the saved pre-Sol match 14 and found the normal delivery instruction beside 0/24, although its map has no Sun. When the saved map lacks Sol, show the progress and fixed target and explain that this map has no Sun for deliveries. Keep the ordinary delivery instruction in matches with Sol. The verifier will reopen the same historical match after the wording change.

## 21 · Implementation and mutation evidence

Implemented at `f6d02e8e2adcdacd02c3bb5cdd07a85e30a66214`. The start transaction fixes the target from actual participants. Progress uses only the permanent Sun items with recorded deliveries, in the same repeatable-read snapshot as the public inventory. This preserves old deliveries, excludes fixture-only inventory and counts overshoot. The Galaxy control opens the Sun in ordinary games and explains the missing delivery site in historical maps without Sol. Increment 25 can use the same shared progress calculation and stored target.

The shared suite passed 81 tests, backend integration 128, isolated PostgreSQL contention 32, and frontend render/interaction 98. Type checks, changed-file lint and the frontend production build passed. The retained mixed-delivery scenario cancels at 18/24, resubmits, reaches 25/24 for both players, and checks every Sun item after a further turn. Maintained and packaged backfill SQL match byte for byte.

The focused report `packages/shared/src/turn-resolution/.stryker/reports/21-swarm.json` records eight kills, one static survivor and zero uncovered. Replacing the material weights physically with an empty object in a fresh process failed the unchanged property on one delivered metal (seed 1824656264, actual NaN, expected 1). The official resolver report `21-turn-resolution.json` records 248 kills, one detected nonterminating mining loop and seven equivalent survivors, with zero uncovered. Two remove redundant refinery filters after input validation. Five remove guaranteed-defined assertions on resolved load or claim records. Galaxy generation and turn resolution source did not change.

## 21 · Independent review of swarm progress

Reviewed `f6d02e8e2adcdacd02c3bb5cdd07a85e30a66214` against STRT-0007, SWRM-0001, PVR-0022 and the historical map ruling in SWUI-0001. The game start transaction fixes the target from its locked participant list. The backfill only sets a missing target for a started match. The player view computes progress directly from the exact public items returned in its repeatable-read transaction. Delivery provenance excludes the old Sun fixture while leaving it inspectable. Alloy components contribute no extra progress.

Independently ran 43 games-router checks, five ordinary unload and simultaneous swarm checks, 13 domain checks, both swarm render states and the corrected historical-map Chromium interaction. A separate oracle checked all 16 target sizes and 12,288 progress results under reordering and repeated reads with seed 343459301. The retained two-player test now cancels at 18/24 and resubmits for 25/24. The historical map explicitly explains its missing Sun, and the ordinary Sun offers delivery guidance. The verifier observed 34/36 with 35 items while the successful worker transaction was held before commit, then 42/36 with 38 items from every participant. Its populated upgrade, retry and real pre-Sol map also passed.

The focused swarm mutation report killed eight of nine with zero uncovered. Fresh substitution of the static weight table with an empty object failed the unchanged property on a single metal. An independent metal-plus-alloy example changed from seven to NaN under that substitution. The resolver report killed 248 mutants, with one nonterminating mining-loop timeout, no uncovered mutants and seven equivalent survivors in existing validated refinery inputs, map lookups and nonempty winner selections. No open findings.

## 21 · Independent Dyson swarm acceptance

Verified `f6d02e8e2adcdacd02c3bb5cdd07a85e30a66214` against all three criteria. Eleven authenticated Chromium scenarios passed on the committed game, followed by five after restarting the services. Both runs exited successfully.

- **Public target and discovery.** At every supported count from one through sixteen, fresh 16-seat games opened with zero progress and targets from 12 through 192 in steps of 12. An additional participant joined and left before each partial match started. The first and last starters saw the same target. A controlled post-start change to seat and roster data left the stored target intact. The Galaxy view’s “Dyson swarm” button opened the Sun, with progress, target, remaining amount and material values directly above its public stockpile. In genuine pre-Sol game 14, the same button instead opened 0/24 on the Galaxy view and explained that its map has no Sun for deliveries. The player had no Sun destination or unload control. Checksums of all 621 stars and the saved planets were unchanged.
- **Ordinary deliveries.** In game 308, mining, hauling, unloading at a colony, refining, loading and canceling at the Sun all left the public total at 0/36. Alice and Charlie used their stationed ships’ ordinary unload controls. One metal and one alloy settled together on turn 22. All three players, including distant Bob, saw 7/36, 29 still needed, both exact items, their delivery turns and histories. The maintained solo flow showed 1/12 after a metal delivery. The preserved real alloy in game 300 yielded 6/36. A populated migration retained prior geography, components and hauling histories and counted one earlier metal and one alloy as 7. A visible historical Sun item with unknown delivery facts contributed zero. A pending ordinary metal unload raised 7 to 8 once across restart.
- **Overshoot and atomicity.** Game 309’s two players started with 22/24 in a controlled fixture, submitted two independent unloads, then saw 30/24, “Target reached” and all ten items after restart. A four-player lobby with one pre-start departure supplied a separate PostgreSQL case. Nine ordinary shipments first delivered 34 metals. Two ships then delivered two metals and one alloy, taking 34/36 to 42/36. A forced commit failure restored the item rows, RNG and public total. A successful retry was held immediately before commit. Two concurrent authenticated reads still returned 34 and 35 public items, including the historical uncredited item. After commit all three clients saw 42 and all 38 items. Each delivery was stamped once. Individual contribution awards and match completion follow in later increments.

## 21 · Acceptance

Accepted `f6d02e8e2adcdacd02c3bb5cdd07a85e30a66214` with reviewer clearance and a pass on all three local criteria. Across 1–16 starting participants the fixed target ranged from 12 to 192. Games 308 and 309 verified ordinary delivery, overshoot and inspection. Upgrade and rollback checks included real and unproven historical inventory, and pre-Sol game 14 retained its original geography. Concurrent readers observed coherent public totals and inventory before and after settlement.

## 22 · Public scores and attribution

Use the settled Sun inventory used by swarm progress to derive production scores, including zero for participants without a credited source. Show public participant totals in the Dyson swarm panel and the production breakdown alongside the delivered item's source names. This lets a player reconcile each score with the recorded material and brings existing ordinary deliveries into the same calculation without a second ledger or backfill migration.

## 22 · Implementation and mutation evidence

Implemented at `bc55f5de02cb8687b2a8fb28771e6eb89613d822`. The public scores and the item inspector use the same production attribution function. The authenticated game view reads scores and inventory from the same snapshot, credits each recorded Sun metal or alloy component to its original miner, and includes zero for participants who supplied none. An item lacking a delivery record earns no points. Existing deliveries work without a migration.

The retained worker scenario ended at 25/24 progress with 17 production points for the miner and zero for the visiting hauler. A second real delivery test checked two metals delivered by another player, before settlement and on the following turn. The shared properties vary producer, refiner and delivering player, mix actual deliveries with fixture-only items, replay cloned and reordered inventory, and include four source metals split between two producers with a third player refining and a fourth delivering. The maintained browser scenario checks a zero score before a shipment and reconciles its new score with the metal’s delivery breakdown.

Shared tests passed 83/83, backend integration 129/129, PostgreSQL contention 32/32 and frontend render/interaction 100/100. Type checks, production build and scoped lint passed. The focused Stryker report `packages/shared/src/turn-resolution/.stryker/reports/22-production.json` killed all 14 scoring mutants, with no survivors, timeouts or uncovered lines among mutants. The official resolver regression report `22-turn-resolution.json` recorded 248 kills, one detected nonterminating mining-loop mutant, seven equivalent survivors and zero uncovered mutants. Two refinery survivors remove redundant metal checks after input validation. Five remove guaranteed-defined assertions for eligible load or claim records. Resolver and galaxy generation source are unchanged.

## 22 · Independent review of production points

Reviewed `bc55f5de02cb8687b2a8fb28771e6eb89613d822` against PROD-0001, PROD-0002 and PVR-0023. Each recorded raw delivery credits its original producer once. Each recorded alloy credits the four producers in its frozen components. The score table includes participants with zero and the item inspector uses the same calculation for a single shipment. The game-scoped, repeatable-read player view derives inventory, scores and swarm progress from the same settled Sun rows. This also credits prior genuine deliveries while leaving unproven fixture items visible and uncredited. The historical map overlay now scrolls for full rosters.

Both retained fast-check properties, both real-router swarm scenarios and all four score/stockpile render stories passed independently. A second oracle checked 6,144 full scoreboards against their individual shipment breakdowns across 1–16 participants, reordered delivery lists and cloned replays with seed 1298008674. The verifier observed four participants at zero during mining, refining and transit, then 2/2/0/0 after the split alloy arrived. A separate overshoot changed scores from 0/34/0 to 2/38/0 across one commit. Concurrent readers saw the old totals before commit, and rollback/retry credited each source once.

The scoring report killed all 14 mutants. The canonical turn-resolution report killed 248. One reversed mining loop timed out, and seven previously reviewed equivalent mutations affected validated refinery inputs, guaranteed map lookups and nonempty winner selections. Both reports had zero uncovered mutants. No open findings.

## 22 · Independent production contribution acceptance

Verified `bc55f5de02cb8687b2a8fb28771e6eb89613d822`. Twelve Chromium scenarios passed, including the maintained mine-to-Sun delivery, the three-player supply chain, historical inventory and a simultaneous overshoot. Five scenarios passed after a separate service restart. Each run exited successfully.

- **Metal.** All three players in game 315 found the contribution table under the public Dyson swarm and read zero for every participant. Mining, colony transfers, refining, loading, travel and canceling a Sun unload preserved those zeros. On turn 22 Charlie unloaded Alice’s raw metal through the ordinary ship control. Every player saw Alice 1, Bob 0 and Charlie 0. The expanded item showed Alice as producer and attributed its single point to her.
- **Alloy.** On turn 23 Charlie unloaded an alloy with two Alice metals and two Bob metals. Each player could inspect all four source histories and the two named two-point awards. The scoreboard then read Alice 3, Bob 2 and Charlie 0, including when Charlie returned home outside vision. A separate five-player match used genuinely mined metals and distinct roles. A and B supplied two each, C refined, D carried the alloy 2 LY and E remained distant. All five read 2/2/0/0/0. Additional real unloads covered four different producers, three-plus-one and four from one producer. Reusing item identities across two matches preserved independent totals.
- **Public update and replay.** Game 316 crossed 22/24 to 30/24 on two ships’ simultaneous unloads. Production increased from 10/6 to 14/8 and remained there after restart. In PostgreSQL, failure rolled back every delivery. Two concurrent readers held the prior 0/34/0 scores immediately before the successful commit. All three readers subsequently saw 2/38/0, counting every source once. A populated upgrade credited genuine stamped metal and alloy at 3/2 and credited a later ordinary metal at 4/2. Game 300’s historical alloy still awarded 2/2/0. Game 261’s unstamped Sun metal remained inspectable with its producer and without a delivery award. No production-scoring acceptance gaps remain.

## 22 · Acceptance

Accepted `bc55f5de02cb8687b2a8fb28771e6eb89613d822` after independent review and checks for each of the three criteria. Game 315 showed 3/2/0 after a raw metal and a 2+2 alloy. In a five-role game neither producer visited Sol, and every participant still saw the same 2/2/0/0/0. Replaying a failed simultaneous settlement preserved all source awards exactly once. All 14 scoring mutants were killed.

## 23 · Exact values for recorded travel

For scoring, interpret each persisted LY number by its canonical shortest round-trip decimal, the value exposed for that individual leg. Convert that decimal to an exact rational before combining legs, computing proportions or summing awards. Thus separate recorded legs of 0.1 and 0.2 LY carry the same weight as one recorded 0.3 LY leg. A leg actually recorded as 0.30000000000000004 keeps that different value. Serialize normalized numerator and positive denominator without JSON numeric loss where exact entitlements cross an API boundary. This gives players a reproducible calculation from their recorded histories and makes equal scores independent of addition order. Physical navigation and recording continue to use their existing rules.

## Audit · Two unpublished commit subjects

The history audit found a standalone GitHub linking verb in each of the implementation subjects for 11 and 14. Neither subject references a ticket. Before publication, replace those two verbs with ordinary descriptions of surveying and adjudicating claims. Preserve each implementation and checkpoint as a distinct commit in the original order. Retain a local recovery reference, compare the exact Git tree of every replacement to its original and record both sets of commit IDs so earlier verification remains auditable. Update the checklist to reference the commits that will reach the draft. Perform this metadata correction after the implementation sequence and before integrated verification. The remote update must remain a fast-forward from the existing draft branch.

## 23 · Implementation and mutation evidence

Implemented at `d26b9df9291059588f251ee8f1f9ec0bb0e7b9df`. Shared scoring reads the settled Sun inventory. Each shipment divides its own one- or six-point pool using the shortest round-trip decimal for each actual LY. The public result uses reduced numerator and positive denominator strings. The item and participant views show two decimal places and enough additional digits to distinguish otherwise equal-looking shares. A recorded delivery with no hauling credits its delivering player. Unproven Sun inventory earns nothing.

The four-source 1-LY haul and 2-LY alloy haul give weights 4 and 8, and scores 2 and 4. Tests exercise component plus alloy travel by the same owner, positive subnormal travel, same-decimal sums and a one-decimal-unit difference, reversed histories and mixed independent deliveries. The retained real two-carrier handoff measured two local legs of 0.0006325002963923135 LY and four subsequent visitor legs. Both players saw shares with numerators 1265000592784627 and 20245665235783339227 over denominator 10123465118188061927 for two delivered metals, including on a later turn. The overshoot worker scenario reported all 25 transport points. Shared tests passed 89/89, integration 130/130, PostgreSQL contention 32/32, frontend render/interaction 103/103, all type checks, scoped lint and the production build.

The focused Stryker report `packages/shared/src/turn-resolution/.stryker/reports/23-transport.json` recorded 47 kills, two nonterminating Euclidean-loop mutants, 15 survivors and no uncovered mutants. Fourteen survivors were static schema/zero constants. Each separately substituted source failed an unchanged assertion with all six tests discovered; the untouched baseline passed all six (`23-static.json`). The remaining mutant reverses the sign of every weight and the common denominator, preserving every normalized ratio. The official `23-turn-resolution.json` reports 247 kills, two mining-loop timeouts, seven equivalent survivors and zero uncovered. The two redundant refinery input filters and five guaranteed-defined assertions have the prior dispositions. Production resolver and generator source stayed unchanged.

## 23 · Independent review of transport points

Reviewed `d26b9df9291059588f251ee8f1f9ec0bb0e7b9df` against HAUL-0001 through HAUL-0003 and PVR-0024. Each stamped delivery allocates its own one- or six-point pool. The score calculation includes every recorded leg. Alloy components carry their original weight and legs on the alloy carry four times their LY. Only a stamped delivery with no recorded distance uses the delivering owner. Public inventory, progress and exact transport shares come from one repeatable-read snapshot. Per-item inspection uses the same allocation.

An independent oracle checked 3,600 participant shares with seed 3216035583, including decimal near-ties, overlapping and repeated hauls, reversed deliveries, subnormal and maximal finite distances. Six retained domain tests, three router scenarios and two Chromium display tests passed. The strengthened two-carrier router case checks both normalized fractions for both accounts and again after an idle turn. Independent display checks preserved a true one-third tie, distinguished its close neighbor, and separated a positive share of 10^-450 from zero. The verifier observed genuine two- and four-point awards for the four-input haul, overlapping shares of 24/7, 15/7 and 3/7, and one final overshoot allocation after rollback and retry.

The focused mutation report killed 47 and timed out two nonterminating Euclidean loops. Fresh substitution killed all 14 static schema/zero mutants with the unchanged tests. The remaining mutant negates all weights and their denominator together, leaving normalized awards equal. The canonical resolver report killed 247 with two mining-loop timeouts and seven previously checked equivalent survivors. Both reports had zero uncovered mutants. No open findings.

## 23 · Independent transport contribution acceptance

Verified `d26b9df9291059588f251ee8f1f9ec0bb0e7b9df`. Nine Chromium scenarios passed on the committed game, including the maintained ordinary delivery, and five passed after a separate service restart. An independent integer-fraction oracle reconciled the public scores with the delivered items’ individual histories.

- **Metal and alloy pools.** A raw metal’s A→B→A journey included detours, repeated legs and a 0.005-LY final leg. Its single point split in proportion to A’s 3.005 LY and B’s 10 LY. In saved game 289, players opened a 16-leg metal with 28.12203755069497 LY by Alice and 12.421049704438872 LY by Bob and saw the corresponding shares of 0.69 and 0.31. Game 300’s alloy remained inspectable by a distant participant, including all four original histories and its separate alloy leg. Zero-distance metal and alloy awarded their full 1 and 6 to the known delivering owner. A real older Sun fixture without delivery evidence showed no transport award.
- **Component and subsequent travel.** In Chromium game 323, three players built two mines and a refinery, and Alice used two transports to bring two metals each exactly 1 LY to Charlie. Charlie refined the four. Bob hauled the finished alloy 2 LY to the Sun and used the normal unload control. All three saw weights of 4 and 8 explained by the histories and the four-times alloy rule, and public awards of Alice 2.00, Bob 4.00 and Charlie 0.00. A separate alloy with a player hauling both before and after refinement awarded 24/7, 15/7 and 3/7. Other items carried beside it used their own individual histories.
- **Precision, public settlement and replay.** Separate 0.1- and 0.2-LY legs tied one 0.3-LY leg. A recorded 0.30000000000000004 produced a genuine difference. Game 322 showed equal shares as 0.50, then close totals as 1.00000000000000003 and 0.99999999999999997. A positive 1/(10²⁰⁰+1) remained distinct from zero. Reversing delivery and input order preserved the reduced fractions. Two other matches returned exactly 1/2 from 1/3 plus 1/6 and from a single 1/2 awarded on different turns. Game 320 crossed 22/24 to 30/24 and retained both ships’ transport shares at 25/5 after restart. PostgreSQL failure and retry preserved 34/0/0 until commit, then all three readers saw 37/4/1 once. The populated historical case retained exact 5/2 whole-point totals for its two players, then 6/2 after a stamped zero-distance metal delivery. End-of-match rank presentation follows in 26.

## 23 · Acceptance

Accepted `d26b9df9291059588f251ee8f1f9ec0bb0e7b9df` after reviewer clearance and independent verification of all three criteria. Three real clients reproduced the epic's four 1-LY components and a 2-LY alloy for a 2/4 split. Raw metal with repeated legs, overlapping alloy haulers, the recorded zero-distance fallback and read consistency under transaction retry all passed. Mathematically equal entitlements earned across different turns stayed equal, and close unequal scores remained distinguishable. Final standings will reuse these entitlements in 26.

## 24 · Implementation and mutation evidence

Implemented at `49ba805d28c1a35f66f253d2e980fc332e5ea948`. The public score table and each settled Sun alloy show the refining award. Two points go to its original refinery owner. Both views read the same settled inventory used for the production and transport awards. A staged alloy, an unproven legacy item and a delivered raw metal contribute zero refining points.

Generated properties covered multiple refinery owners and distinct producers, refiners and carriers. Reordering and reloading the same deliveries retained their exact scores. Two ordinary refineries produced separate alloys for a visiting ship to deliver together. Both authenticated players saw the same four points, cargo attribution and subsequent score. The retained overshoot scenario held at six refining points after a canceled unload, then reached eight at 25/24 swarm progress. The inspector regression names the refiner, shows their two points and keeps the source producer and delivering carrier distinguishable.

Shared tests passed 91/91, backend integration 131/131, isolated PostgreSQL contention 32/32 and frontend render/interaction 105/105. Package type checks, the production build and scoped lint passed. The focused Stryker report `packages/shared/src/turn-resolution/.stryker/reports/24-refining.json` killed all 13 scoring mutants, with no uncovered mutants or timeouts. The official `24-turn-resolution.json` records 247 kills, two detected mining-loop timeouts, seven equivalent survivors and zero uncovered. Two survivors remove redundant refinery input checks after validation, and five remove guaranteed-defined checks for load and claim records. The production worker and galaxy generator did not change.

## 24 · Independent review of refining points

Reviewed `49ba805d28c1a35f66f253d2e980fc332e5ea948` against RFPT-0001, RFPT-0002 and PVR-0025. A settled alloy adds two points to the refinery owner frozen at creation. Staging, transfers, cancellation, unstamped historical Sun items and raw deliveries add zero. The score table projects every participant, including zero, from the same repeatable-read snapshot as production, transport, swarm progress and item details. The corrected inspector example shows the refinery at hex three on turn nine, after its four source metals were mined, followed by the carrier's turn-15 trip and turn-16 delivery.

Both shared properties, eight router integration scenarios and the delivered-alloy Chromium inspection passed independently. Two real clients read four points for the refinery owner after a visitor delivered two alloys. The separate overshoot case retained six points on cancellation and counted eight after all four delivered alloys. A second oracle checked 4,096 mixed-inventory scoreboards across 1–16 participants, verifying all three award categories, swarm progress and unchanged source records on reversed and cloned reads, using seed 3284317047. The verifier observed distinct refinery owners on simultaneous overshoot deliveries, a distant public observer, old stamped and unstamped alloys, and rollback followed by a single settled award.

Focused mutation killed all 13. The canonical resolver report killed 247 with two mining-loop timeouts and seven previously checked equivalent mutations in validated refinery selections, map lookups and nonempty winner selections. Neither report had uncovered mutants. No open findings.

## 24 · Independent refining contribution acceptance

Verified `49ba805d28c1a35f66f253d2e980fc332e5ea948` against three isolated PostgreSQL runs and eight Chromium checks, including authentication setup, the maintained mine walkthrough, and an application restart.

- **AC1.** In game 329, Alice and Bob mined two metals apiece. Alice hauled the four metals to Charlie, Charlie refined them for public pickup, and Bob loaded, carried and unloaded the alloy at the Sun. All three saw Charlie earn 2 refining points. Their production totals were 2/2/0 and their transport totals were 2/4/0. In game 328 two different refinery owners earned 2 each from crossed deliveries in the same turn as two raw metals. All four items remained available to inspect as progress rose from 22/24 to 36/24.
- **AC2.** Five authenticated participants saw zero refining points through extraction, refinement, an ordinary visitor unload back into the refinery colony, release, reload, travel and cancellation at the Sun. A second finished alloy remained at the colony and earned zero. Delivering 34 raw metals alone also earned zero. On populated upgrade the historical stamped alloy earned 2 for its refinery owner. An unstamped alloy with a known refinery owner remained at zero, including after an older pending raw unload settled.
- **AC3.** Galaxy → Dyson swarm opened the public Contribution points table. Expanding an alloy in Public drop-off showed its refinery owner, the two-point award, the delivering player, and the four source metals. The ordinary Unload cargo action settled the award. New sessions after a service restart recovered the same records and totals in games 325/326 and earlier games 300/323. Independent database clients also held an overshoot settlement before commit, forced rollback, retried it and read all four identical deliveries once. The three players, including the distant observer, saw final refining 2/2/0, production 4/40/0, transport 43/4/1 and swarm progress 48/36.

The supply-chain browser scenario fixed the starting geography and ship positions. Participants performed mining, construction, transfers, travel and final unload through the normal controls. No outstanding 24 acceptance gaps.

## 25 · Deadline disclosure and saved matches

“When a player views a match before it starts, show the last playable turn, 100, and explain that reaching 12 swarm progress per starting player can end it earlier.” The accepted bounded-length decision requires both facts to be available before play.

“When a previously running match is upgraded with enough recorded evidence to determine its ending, use the first settled turn through 100 that reached its target, or turn 100 if it settled below target. Include every recorded delivery through the ending turn in the final progress and scores. Keep later historical records inspectable and exclude their deliveries from that result.” Genuine delivery turn stamps and the settled turn boundary establish the result. An open turn 100 remains playable. Retain any prior final outcome already recorded by an older game, and keep previously running matches with neither condition open. When closed, any later pending plans grant no payouts or turn advancement. This avoids granting a post-deadline win or erasing history from matches that predate endings.

## 24 · Acceptance

Accepted `49ba805d28c1a35f66f253d2e980fc332e5ea948` with independent clearance of all three criteria. Game 329 reproduced the complete public production 2/2/0, transport 2/4/0 and refining 0/0/2 breakdown. Other games verified multiple refiners on the same overshoot turn, genuine and unstamped historical alloys, and atomic rollback/retry. The 13 scoring mutants were killed.

## 25 · Earlier ended games without a result

Some existing games can carry an ended status and timestamp without a recorded shared outcome. Keep those games ended and readable, and show that their original outcome is unavailable. Do not infer a new winner or loss from their current board. For newly decided games, persist the outcome and final turn in the settlement transaction and apply that turn as the common cutoff for progress and all three scores. Historical records after the cutoff remain inspectable with their score status explained.

## 25 · Historical ended game without a turn row

The verifier found a saved map, roster and ended timestamp whose original turn and outcome rows are absent. The player view returned TURN_NOT_FOUND. When a participant opens an already-ended historical game with saved match data and no turn row, show a read-only terminal view with its known facts and mark its turn and original outcome unavailable. Keep saved public geography and inventory accessible where supported by their records. Do not assign a fictitious turn, payout, result or rank. A missing game or unauthorized viewer still follows the existing access rules. This is the narrowest fallback that keeps an ended match readable and accurate.

## 25 · Implementation and mutation evidence

Implemented `992b8b3fcb8ccbfe27b0b32f5c506ab8aef01eca`. After all valid orders settle, the worker reads the genuine Sun deliveries, decides success before the turn-100 deadline loss, and saves the result in the same transaction. Final observations use the actual closing turn. All final participants can navigate the map and inspect the Sun inventory and contribution scores. A terminal subscription update refreshes the still-open page even when the turn number stays the same.

- Final conditions have seeded, replayable properties. Two ordinary multiplayer scenarios reverse the last two unload submissions and verify identical 25/24 progress, scores in all three categories, the full inventory, and rejection of further action. A solo match stays open through turn 100 and closes with 0/12. The old-schema backfill and no-turn regression passed with independent PostgreSQL sessions. A held row exposed the old 14/12 result before commit and the frozen 13/12 result afterward, with all 14 shipment records still inspectable. A saved ended game without a turn remains readable with unknown final turn and outcome.
- The shared suite passed 93 tests, backend integration passed 133, the selected PostgreSQL suites passed 6, and the frontend interaction suite passed 44. All three packages typechecked, the frontend production build succeeded and scoped lint passed.
- The official `mutation:turn-resolution` report is saved locally at `packages/shared/src/turn-resolution/.stryker/reports/25-turn-resolution.json`. All 12 ending mutations were killed. Across 268 mutations, 259 were killed and 2 extraction-loop mutations timed out. Seven equivalent mutations survived: two redundant validated refinery filters and five defined-value assertions on previously selected load and claim groups. No mutation lacked coverage or produced a runner error.

## 25 · Independent match-ending acceptance

Verified `992b8b3fcb8ccbfe27b0b32f5c506ab8aef01eca`. Three independent PostgreSQL runs and 13 final Chromium checks exited successfully, including the retained game creation, listing and mining-to-Sun flows. The browser runs restarted the services and reopened earlier successful and lost matches under fresh sessions.

- **AC1.** The lobby disclosed 12 swarm progress per starter, early shared success and the last playable turn of 100. Through ordinary Sun unload and Lock in, solo game 360 won on turn 1 at 12/12. In three-player game 359, turn 99 opened turn 100 normally. Two ships then completed it at 48/36. In game 361 both players lost at 23/24. The real worker also verified exactly 24/24 succeeds on 100 and no deliveries gives a solo loss at 0/12. Timed closure and all-ready closure both settled. No next turn or processing job appeared after an ending.
- **AC2.** Each participant, including the distant third player, could inspect the same outcome, final turn, progress, target, category totals and individual deliveries. View Dyson swarm linked the final banner to the public totals. Planet and ship pages remained readable. Submissions and cancellations across all eight order types, mine output and ready/unready changes were rejected for the finishing turn and the next turn. Fresh sessions recovered games 346–348. Eight populated database cases verified earliest completion, a later deposited alloy remaining visible and excluded, a late post-100 delivery preserving a loss, an open 100 resolving its pending unload, an earlier open game, and protection of a preexisting recorded result. Old ended records with unknown outcomes remained readable, including when all turn rows were absent. The database retained the timestamp and stored map, ship and inventory, exposed null for unknown turn/outcome and denied a nonparticipant. No past-cutoff queued plan paid out. Chromium inspected post-cutoff attribution in game 330, unrecorded endings in 331/339 and the pre-Sol swarm link in 340.
- **AC3.** Two different owners delivered two alloys and two raw metals on turn 100. All three clients in game 359 saw production 40/4/0, transport 41/7/0 and refining 2/2/0. Reversing which player submitted first and the order of items produced the same ending and all three equal score ledgers. A separate early finish forced rollback after all four delivery writes. Readers saw 34/36 and no outcome until the retry committed. Four identical delivery records then appeared once, progress reached 48/36, and the worker stayed idle. Late submit, cancel and readiness requests failed before settlement and after it.

The deadline scenarios fixed the starting turn, cargo and past deliveries. Players submitted the decisive unload and locked in through normal controls. The final recheck covered the corrected turn-subscription query and planet-page import. No outstanding 25 acceptance gaps.

## 25 · Independent match-ending review

Reviewed `992b8b3fcb8ccbfe27b0b32f5c506ab8aef01eca` against SAVE-0001, END-0001, END-0002, PVR-0026, PVR-0027, DB-0004 and LOB-0001. The finishing transaction records every ordinary turn effect, then checks the settled Sun inventory for success before applying the turn-100 limit. A finished game has no next turn. The deadline worker ignores old jobs, and the open-turn guard rejects later commands. Final scores and progress share the recorded turn cutoff. An already-ended historical game with no saved turn remains readable to its participants with turn and outcome unavailable.

Rechecked the working link from historical planet pages to the pre-Sol progress panel, same-turn refresh on completion and two opposite final unload submission orders. Independently ran both shared ending properties, both Galaxy component interactions, both PostgreSQL compatibility tests and all five swarm API cases. A separate 10,500-case end-decision oracle passed with seed 11829476. An independent 180-game migration check with 25,205 inventory records passed with seed 193837144 and preserved the result on replay. The verifier also confirmed the final commit in three PostgreSQL campaigns and 13 Chromium checks, including rollback, retry and final reads.

The official turn-resolution mutation report killed every one of the twelve new ending mutants. Overall it recorded 259 kills, two nonterminating extraction-loop timeouts, seven previously reviewed equivalent invariant checks and zero uncovered mutants or errors. No open findings.

## 25 · Acceptance

Accepted `992b8b3fcb8ccbfe27b0b32f5c506ab8aef01eca` after independent reviewer clearance and verification of every criterion. Solo victory was 12/12. Turn 100 yielded victory at 24/24 and 48/36 and loss at 23/24 and 0/12. The full 48/36 result, all players' three scores and all delivered items survived rollback, retry and restart. Terminal games rejected later gameplay requests and scheduling. Saved games preserved known endings and exposed missing records accurately. Official mutations detected all twelve new boundary changes.

## 26 · Finding the standings

A success banner links to Final standings on Players. Use the existing public score source and finishing-turn cutoff, exact rational totals, and a stable participant-ID order inside each tie. This keeps every tied winner visible and gives players a direct path from their result to their contributions and the Sun’s individual shipments. A shared loss and an unavailable older outcome retain their corresponding terminal messages. Neither produces a winning rank.

## 26 · Implementation and mutation evidence

Implemented `4d819f64802f6098c5a74ec55e4e9e0fa4a035f2`. Successful matches expose exact rational totals and competition ranks derived from the public production, transport and refining scores at the stored ending turn. The outcome banner opens Final standings on Players. Each row shows its rank, all three category amounts and total; each first-place participant is marked Winner. The display adds precision when different totals would otherwise look equal. Saved losses and unavailable historical outcomes have no winning ranks.

- Seeded replay checked 300 rosters of 1–16 players, both input orders, exact totals and competition positions. A separate case distinguishes scores differing by one part in 10⁸⁰ and checks ties at two different ranks. The ordinary 25/24 multiplayer finish returned totals of 44 and 6 from its recorded category amounts. An upgraded solo match counted only the 13 shipments through its final turn for a first-place total of 26, while the fourteenth shipment remained inspectable.
- Shared rules passed 95 tests, the backend integration suite passed 134, both historical PostgreSQL cases passed and frontend browser interactions passed 46. All package type checks, scoped lint and the production frontend build passed.
- The focused `26-standings.json` campaign killed all 36 mutations, with zero survivors, timeouts or uncovered mutations. The official `26-turn-resolution.json` campaign killed 259, timed out on two nonterminating mining-loop mutations, and left the seven equivalent mutations already verified in 25 (two redundant refinery filters and five guaranteed-defined assertions in load and claim handling). No mutations lacked coverage or produced errors. Both reports are in `packages/shared/src/turn-resolution/.stryker/reports/`.

## 26 · Independent final standings review

Reviewed `4d819f64802f6098c5a74ec55e4e9e0fa4a035f2` against RANK-0001, PVR-0028 and RSLT-0001. The authenticated read uses the same final-turn inventory cutoff for all three public award categories, progress and standings. It derives each participant’s total with exact fraction arithmetic. The Players table marks every first-place player as a winner, gives the next player the correct competition rank and preserves the same participant-ID order within each tie for every viewer. A solo win has the same breakdown. A loss has a shared loss message. An archive with no recorded outcome has no standings.

Ran both shared ranking tests, all six swarm API checks, both PostgreSQL historical match tests and six browser component tests for the outcome link, solo finish, shared loss, close fractional totals and multiple joint winners. Seed 26001 exercises generated score maps, reversed insertion order and cloned replay. A separate oracle calculated rank as one plus the number of strictly greater totals on an independent integer scale. Seed 501026 passed 50,510 checked ranks, exact totals and display labels over 3,000 rosters and their reversals, covering every participant count from 1 through 16 and decimal scales through 121 places.

Inspected both final reports. All 36 ranking mutants were killed. The whole resolver recorded 259 kills, two known nonterminating extraction loops and seven previously reviewed equivalent substitutions in refinery selection, cargo loading and claim resolution. Neither report contained uncovered mutants or errors. No open findings.

## 26 · Independent final standings acceptance

Verified `4d819f64802f6098c5a74ec55e4e9e0fa4a035f2` against three isolated PostgreSQL campaigns and 13 final Chromium checks, including ordinary game and mine regressions. The browser also reopened games 363–365 after restarting both services.

- **AC1.** From the success banner, all three participants opened Players → Final standings. In game 371 Alice had 20 production, 21 transport and 0 refining for 41. Bob had 19, 20 and 2 for 41. Charlie had 1, 1 and 0 for 2. Returning to the public Sun table and opening the two decisive deliveries confirmed the separate source producers, the three transport points earned by each alloy hauler and Bob’s two refining points. All three clients saw the same scores, order and winners.
- **AC2.** At 35/36 progress Alice led Bob 36 to 32. Bob’s raw metal alone reached the target. Alice’s simultaneous delivery of Bob’s alloy raised the full progress to 42/36 and made Bob a joint winner. Reversing the unloading order and player join order yielded identical scores and ranks. A forced settlement failure and retry kept the old result until commit and counted all four deliveries once. In solo game 374 the ordinary final unload gave the sole player 8 production, 12 transport and 4 refining, first with 24. Historical game 330 retained its turn-4 ledger and displayed its later alloy as excluded. Previously recorded loss and unknown legacy outcomes had no standings.
- **AC3.** Game 371 displayed **1st, 1st, 3rd** and marked both tied players Winner. In game 372 one player earned 1/3 then 1/6 transport across shipments and another earned 1/2. Both finished at exactly 65/2 and displayed 32.50. The reverse sequence tied identically. Game 373 preserved the difference from a recorded 0.30000000000000004 LY leg and displayed Bob first at 32.50000000000000003 and Alice second at 32.50. Separate four-player settlements produced 1/1/1/1 and 1/2/2/4. Both participants in a 23/24 deadline loss saw “All players share the loss” and no winning rank.

The browser fixtures controlled prior deliveries and movement histories for the precision cases. Players submitted the finishing shipments and locked in through ordinary controls. No outstanding 26 acceptance gaps.

## 26 · Acceptance

Accepted `4d819f64802f6098c5a74ec55e4e9e0fa4a035f2` with independent review and three criteria cleared. Game 371 reached 42/36, with two players scoring 41 and both winning, followed by third on 2. Separate shipments yielded exact rational ties and genuinely distinct close totals. Solo 374 won with 24 total. A shared loss awarded no winning rank. All 36 ranking mutants were killed. Proceed to integrated verification and the final branch audit.

## Audit · Verified commit identities

The local recovery ref `refs/codex/recovery/prototype-one-pre-subject-audit` preserves the original checkpoint `a6bd3eb8e14a35eaabfe60092ad69f8d2d90beed`. The replacement checkpoint is `c7cc25e81ecbee13f79fbc3ba6d94cd386d1eceb`. Comparison of each of the 34 rewritten commits confirmed identical Git trees, author and committer identities, timestamps, message bodies and ordering. Only the two designated subjects changed. The new parent IDs link the replacement commits. The common parent is `d9d5b0fb0da3627d5ce89ca15bdad95fa69ab849`. The remote-tracking tip `d3f3184d8906b263fea4f6b0a39432357f4d6fe1` remains an ancestor.

The original verification entries retain the IDs used when their tests ran. These replacement IDs identify the same implementation trees on the experiment branch. The checklist uses the replacement IDs.

| Increment | Original implementation                    | Replacement implementation                 |
| --------- | ------------------------------------------ | ------------------------------------------ |
| 11        | `74976b50b9aab8a6647623f7fb68a98c8f42bddc` | `b8075f4f92285be5a0329a0369c7fd7bb58cfe9d` |
| 12        | `ce4a0b68770601ef425b85a144edec30004100fd` | `2fd88a28d3e5d9bc5bc0ff4f3b66fbb32af11c75` |
| 12a       | `b87857e2c8ddcee200a69ce7d88d08a0c7b75fd2` | `6c5cc5f3561b7aef6f4ffb4d2eb4bbc39763ef19` |
| 13        | `eb5eb68676ec64528a45888c495d320797697945` | `d6a799e19a8f98e18977836fc8e340b164822d73` |
| 14        | `8354e9c6e6419746b7c6c5ef30b5712d36284d78` | `d8ace157a275f71315688536d58037135df4ac39` |
| 15        | `cd26064b854dcb382f1abb449e3c9fb9a956d764` | `91cc850008826e7cba34863cfbe3ad21065b19c7` |
| 16        | `3d2283e1df1ac444e8904b257337ab442192e1d7` | `d04821af568373637e156043778cf3fadb73b4a1` |
| 17        | `e6b5fe71307aa1151f9e02ab7983929916f7ab35` | `8f086fb527a60ff0b58aeec58c896c5956e5330e` |
| 18        | `c90498d3f4eb530977e52145294a434a547aace1` | `e2d30da8435eb34afa6005ba114f0b178dbbdc4d` |
| 19        | `72e62925ad7009161b294db45117600ec430600e` | `8e1d2a24f55595c5c665ce358704b085e39c5145` |
| 20        | `45f361e51f66315c064a62a367a35bf4832276a2` | `568b7d538c60ca1490591b8501850dc1455a487c` |
| 21        | `f6d02e8e2adcdacd02c3bb5cdd07a85e30a66214` | `6476ea0d41537114a634106e80fd0d9cc429d4de` |
| 22        | `bc55f5de02cb8687b2a8fb28771e6eb89613d822` | `10e93713fc18a8b5693a8ab2b47f8c0d42bb23e6` |
| 23        | `d26b9df9291059588f251ee8f1f9ec0bb0e7b9df` | `43cec4ba324c4fd5f1708288bd63bc357b312f79` |
| 24        | `49ba805d28c1a35f66f253d2e980fc332e5ea948` | `4096d6086fb1d995597ed1f162f39a0fb9432860` |
| 25        | `992b8b3fcb8ccbfe27b0b32f5c506ab8aef01eca` | `8f11f5f1f5177632101416d043176c670b2faf72` |
| 26        | `4d819f64802f6098c5a74ec55e4e9e0fa4a035f2` | `c0b5dac6fe90317e3a3df88186f23d75c390e881` |

## Final integrated multiplayer acceptance

Runtime and metadata verified at `2c0482359d3fb0d229a5c86bf287480a9c0cb067`. Game 377 exercised 25 consecutive turns, 76–100, under three authenticated Chromium players. The fixture placed the home planets, three unowned destinations and the Sun at measured distances, set two deposits to 14 and 12, and advanced the initial calendar to turn 76. After setup, the players built and moved three colony ships, claimed all three destinations, paid for two mines, one refinery and an additional transport, and created all material through ordinary game actions.

- **First delivery.** Alice and Bob each mined two metals. Bob released his first pair from private drop-off, then chose public pickup for subsequent output. Alice loaded all four items onto two ships. Each component recorded one light-year hauled by Alice on turn 83. Charlie refined the four named items into a public alloy on turn 85. Bob loaded it, hauled it two light-years on turn 87 and used the normal Sun unload on turn 88. All clients inspected the source IDs, producers, haul legs, refiner and deliverer. Production was 2/2/0, transport 2/4/0 and refining 0/0/2.
- **Finishing shipments.** The same mines and refinery supplied five further alloys and two raw metals. Three ships submitted separate orders on turn 100. Both owners saw their own plans and Charlie saw none. Two alloys and two metals took public progress from 24/36 to 38/36. The two raw metals added four contribution points for Alice and brought her level with Bob. Alice earned 14 production, 18 transport and 0 refining. Bob earned 12, 20 and 0. Charlie earned 0, 0 and 12. The standings marked Alice and Bob joint winners on 32, followed by Charlie in third on 12. The eight delivered items accounted for all 26 distinct extracted metal units. Both deposits reached zero and the game had no turn 101 or open processing job.
- **Persistence and settlement.** An independent authenticated PostgreSQL campaign repeated the supply chain, rejected a visitor load before the release settled, and confirmed post-game submissions, cancellations and readiness changes were rejected. A deferred failure on the last batch rolled back every delivery. All three clients still saw 24/36 with no outcome until the retry recorded the complete result once. Following a restart of both application services, three fresh browser sessions reopened game 377, compared the saved standings, Sun item IDs, frozen component histories and award details, and inspected the exhausted colonies.

Both native multiplayer scenarios passed. Their joint invocations also ran the reviewer’s separate scenarios, whose first fixture failures and reruns are recorded separately. The paired loss and solo checks belong to that independent review. No further multiplayer acceptance gaps were found.

## Integrated verification · Solo supply, shared loss and history audit

Verified QA candidate `2c0482359d3fb0d229a5c86bf287480a9c0cb067`. The final independent Chromium invocation exited 0 with seven passes in 34.3 seconds, including Clerk setup, three acceptance checks and the maintained refinery test.

**Solo supply.** Games 379 and 382 each started from a newly generated seed-1234 galaxy with one participant in a two-seat lobby, 100 credits, a protected home, a transport, a trade center and a shipyard. Every order, trip and turn advancement used the normal browser controls. Alice bought the colony ship on turn 1 and had 75 settled credits after the trade income. She flew to 45:87:30, claimed the planet and bought a 15-credit mine on turn 4. The new mine had an empty pile and all ten deposit units. On turn 5 it produced two metals as she built a 25-credit refinery and flew the starting transport to the new colony. Four metals from turns 5–6 became one alloy on turn 7. Four more from turns 7–8 became the second on turn 9. The display showed all eight source IDs and the producer. The deposit reached zero. On turn 10 Alice loaded both alloys into the transport. Each recorded four actual flight legs on turns 11–14, including the final 0.9399984336949114 LY. The ordinary turn-15 Sun unload took progress from 0 to 12/12. The first-place result showed 8 production, 12 transport, 4 refining, 24 total and Winner. Both public delivery records retained their four distinct source metals, owner, hauling and final delivery turn. Reload and a new service session recovered the result in game 379. The solo campaign used no prepared inventory, altered balances, injected actions or accelerated turn numbers.

**Shared loss.** Two normally joined participants in game 383 used Lock in on turns 99 and 100. A controlled setup supplied the open turn 99 and its scheduling row. The worker opened turn 100 and then closed the unfinished match at 0/24. Both clients saw the shared loss, retained their roster on reload and had no winning rank or readiness control. Authenticated readiness and movement submissions for turns 100 and 101 each returned HTTP 409 with the closed-turn explanation. PostgreSQL retained final turn 100 and zero later processing jobs. New sessions for both participants also reopened the older 23/24 loss in game 361.

**Commit identity.** Compared the 34 first-parent commit pairs from `d9d5b0fb` to the original and rewritten checkpoints, independently of the mapping table. Every pair had the same complete tree, author/committer identities and dates, message body and parent position. Exactly two subjects changed. Verified all 28 checked implementation entries, including 03a and 12a, against their independently reviewed heads. The first eleven accepted increment heads were unchanged. The next seventeen had identical trees under the replacement IDs. The final implementation `c0b5dac6` and the stable QA candidate differ only in the progress checklist and run log.

Early temporary probe runs used an invalid one-seat lobby limit, an incorrect label for the center hex, an incomplete controlled turn schedule and an untrusted localhost certificate in the separate HTTP request client. Corrected the probe, repeated the complete solo and loss cases, removed the temporary scenario and released the browser services. No product repair or open finding.

## Integrated repository checks

The integrated QA candidate was `2c0482359d3fb0d229a5c86bf287480a9c0cb067`. Root tooling passed 235 tests. The backend passed 180 tests across the integration, PostgreSQL concurrency and type projects, the shared package passed 95 tests, and the frontend passed 108 browser component tests in 47 files. The backend coverage run measured 89.11% of lines and 86.84% of branches. Shared coverage measured 90.26% of lines and 84.80% of branches.

Root and package typechecks, lint, formatting, the frontend production build and the Storybook production build all exited 0. The packaged custom migrations matched their maintained sources after synchronization. All six regenerated seeded preview files matched the tracked SVGs byte for byte. The redacted full-range Gitleaks scan inspected 64 commits and reported no leaks. Storybook emitted third-party bundler and Node deprecation warnings during its successful build.

Both official mutation commands passed. Galaxy creation reported 179 killed, two timed out and 49 surviving among 230 mutants. Turn resolution reported 259 killed, two timed out and seven surviving among 268. Neither suite reported an uncovered mutant or an error. Every mutant identifier, source location, replacement and final status matched the previously reviewed 03 galaxy and 26 turn-resolution reports, so their recorded individual dispositions apply to this candidate.

After both independent player campaigns released the test services, the full maintained Chromium suite passed **47 of 47** in 2.1 minutes (two workers, exit 0). During the explicit full-page reload in the observation scenario, Vite forwarded a blank tRPC error from the open turn-state subscription. A fresh-server run of that scenario reproduced the development log entry at reload and passed all four checks, including authentication. The reopened planet showed its saved observation, deposit and surface. The generic subscription error logger predates the experiment. The full run retained its [local Playwright HTML report](../../../packages/frontend/playwright-report/index.html).

## Final acceptance and history audit

All 28 ordered increments passed independent review and hands-on verification. The branch contains 33 implementation commits from this run. Each checklist entry names its own reachable implementation commits, including the separate planet-view increment 03a and scout increment 12a. A comparison of all commit messages found no ticket references or issue-linking keywords. The local recovery reference and the mapping above preserve the audit trail for the two subject corrections. The existing remote draft head is an ancestor of the accepted branch.

Independent runs on `2c0482359d3fb0d229a5c86bf287480a9c0cb067` exercised a generated solo opening through its turn-15 victory, a three-player supply chain through turn 100 and two shared losses. The solo player’s two alloys scored 24. In multiplayer, 26 mined metals became six alloys and two raw deliveries, and the final 38/36 produced two winners on 32 and third place on 12. Turn-100 losses stayed readable after restart and rejected further play. The full maintained Chromium suite passed 47/47. The integrated runs used a fixed normal seed for solo and controlled starting geography, deposits and calendar for the exact multiplayer calibration.

## Decisions and limitations for human review

- The experiment starts each participant with 100 credits, pays 10 per operating trade center per turn, and sets the public swarm target at 12 progress per starting player. Construction and ship prices are in the tuning entry above. The solo run shows these values support a turn-15 win on the sampled seed. The runs establish playability on the exercised routes. Balance across other galaxies and human play styles remains a playtest question.
- Transport uses the recorded decimal LY for each individual leg, exact fractional shares for scoring, and a normally two-decimal public display with additional precision for close totals. A genuine historical delivery with zero recorded distance gives its whole transport pool to the recorded delivering owner. An unstamped item at the Sun remains inspectable and awards no points. These choices preserve provenance and make ties reproducible.
- Older maps retain their geography. A pre-Sol map can show progress but has no Sun destination. Early observation rows without historical source positions retain their saved sightings. Earlier hauling without records, missing terminal turns and unknown old outcomes remain explicitly unknown. A recorded ending uses its finishing-turn cutoff for scores while later saved items remain inspectable.
- Final mutation reports retain 49 galaxy survivors and seven turn-resolution survivors with zero uncovered mutants in either suite. Their individual dispositions and the two timeouts in each suite are recorded above. A development subscription diagnostic can repeat during full-page reload. The isolated rerun recovered the expected observation, buildings and deposit. Browser coverage here used Chromium.
- The existing draft is the handoff for human review and the merge decision. The prototype tuning and historical compatibility choices are recorded as experiment decisions.

## 13 · Hosted colony ship walkthrough

The first draft push passed the local 47-case browser suite. Hosted Chromium passed 46 cases and hit the default 30-second limit in FLET-0005. The implementer is inspecting the archived trace to determine whether the failure is the total test duration or a game interaction. The acceptance criteria and FLET-0005 stay in force. Scope any correction to the observed cause and verify the complete player task before the next push.

## 13 · Hosted test duration decision

The hosted trace shows the build, travel, arrival, claim and surviving transport succeeded before the total elapsed time reached 30 seconds on the final return to the new colony. Allow 90 seconds for this multi-turn FLET-0005 case, consistent with the maintained mine-to-refinery walkthrough. Keep every action, expectation and individual wait in place. Recheck with an independent player walkthrough and the full hosted suite. The game rule and runtime behavior are unchanged.

## Integrated code-health review

At the first hosted head, CodeScene reported declining health in the gameplay repository, turn repository and galaxy map, 32 added files below its 10.0 target, and complexity or nesting findings. The counts overlap. The independent reviewer is assessing whether the findings expose an observable defect or require a broader maintenance effort. Keep the existing code-health policy in force. The full local supply-chain, settlement and browser checks passed; the hosted colony-ship elapsed-time finding is tracked separately above.

## Code-health disposition for the draft

The independent reviewer inspected the three declining hotspots and the critical annotations. The cancellation queries scope their locked work to the game, turn, participant and order. The worker loads the claimed turn in its transaction. The galaxy star receives an authenticated projection. The remaining critical annotations cover planning, pure resolution and scoring, geometry and a generator test. The reviewer identified maintenance and future drift risks and found no reproducible gameplay, privacy or transaction defect.

Retain the existing CodeScene thresholds and report its failed check on the draft. Clearing its 10.0 new-file target and hotspot gates would require a separate effort across the gameplay repository, worker transaction boundary, planning use cases, map and their tests. That redesign extends beyond the 28 local increments and their verified behavior. For human review, prioritize the repeated cancellation queries, the worker’s snapshot loading function and the map’s combined drawing and interaction code. No conclusion about branch-protection settings was drawn. The human owns the decision about this maintenance work and any merge.

## 13 · Hosted walkthrough correction and recheck

The archived hosted trace on `783ba92b` recorded a 30-second case timeout during the final readback of the surviving transport's home station. That assertion and the final claimed-owner, command-center, construction and absent-ship assertions all completed successfully during teardown. The result was 46 of 47 passing. Commit `ec63acf7878d3e79711e419f52d640924d18c904` sets a 90-second overall limit on this one walkthrough. The diff adds one line and preserves each action, assertion and individual timeout.

Independent review of the committed change passed the two ship-domain tests and six shipyard router tests. The verifier ran the maintained colony walkthrough in 14.382 seconds and an independent seeded two-player walkthrough in 24.403 seconds. All five native cases, including authentication, passed on the repair commit. The verifier also checked the PostgreSQL path, zero cargo slots, survey behavior, tuning and the populated migration. The native services were released and the temporary verifier spec was removed.

## 13 · Independent recheck after the hosted timeout

Verified `ec63acf7878d3e79711e419f52d640924d18c904`. The retained Chromium walkthrough passed in 14.382 seconds. A separate two-player walkthrough passed in 24.403 seconds. Playwright reported five passes including authentication, with zero retries. In the first independent run, the test reloaded while its cancellation request was in flight. Waiting for the server acknowledgement before reloading verified the saved refund.

- **Yard and build.** The yard offered Colony ship at 35 alongside Scout and Transport. A paid build stationed the individually selectable `C-1-1-1` at home in game 412. A separate tuned price of 37.25 applied to new orders while an already saved 35-credit order settled at its quoted price.
- **Movement and arrival.** Move from the ship and Move here from the target quoted the same trip from `45:78:15` to `45:77:15`. The owner flew there in one leg. The planet remained unclaimed after arrival and another stationary turn. Only a separately submitted claim changed its owner and added a command center.
- **Capabilities.** Inspection showed zero cargo slots, thrust 64, empty mass 4 and speed 4 LY per turn. An authenticated load of a stored metal failed for the colony ship after the transport successfully reserved and released that same item. The worker included exact 1.5-LY points in current and flyby vision and excluded adjacent outside points. Repeated migration preserved six previous ships and the earlier orders.
- **Cancellations.** Canceling the private yard order released its 35 credits, restored 100 available and allowed a replacement. Canceling travel while the turn was open restored the entire 1.1996994092350017-credit fare and all 75 available credits. The ship could immediately replan from the other entry point. The independent worker run also verified cancellation while ready and that another reservation remained intact.

All four criteria passed. The only package change since the integrated candidate is the maintained scenario’s total time allowance. Its assertions, application and migrations are identical, so the integrated multiplayer findings still apply. This recheck used local Chromium. The hosted rerun is tracked separately.

## Final handoff after hosted verification follow-up

Both independent agents cleared `ec63acf7878d3e79711e419f52d640924d18c904` against all four colony-ship criteria. The scoped change increased only the elapsed-time allowance for one browser case. The maintained case passed in 14.382 seconds and the independent two-player task in 24.403 seconds. The separate integrated verifier compared the complete package change with the integrated candidate and confirmed the same runtime delivered the solo and multiplayer results above.

The final checklist contains 28 accepted entries and 34 increment-specific commits. It includes the original 33 implementation commits and the separately reviewed colony walkthrough adjustment. The hosted browser suite is repeated on the republished draft. CodeScene’s maintainability findings, the prototype tuning, historical compatibility and development reload diagnostic remain the points for human review. The PR check panel records the hosted results for the current draft head.

## 23 · Hosted multi-hauler coverage duration

Hosted Chromium passed all 47 cases at 87e736e6, including the original colony-ship failure. Backend coverage hit the default 15-second test duration in the real-turn multi-hauler scenario PVR-0024; 34 other files passed. Preserve the real multi-actor settlement and exact public shares. Diagnose the timing before changing the scenario or its bound. The existing CodeScene disposition still applies.

## 23 · Coverage test duration decision

On the preceding hosted run the unchanged multi-hauler test passed in 9.085 seconds. On this run it took 15.128 seconds before Vitest enforced its 15-second limit. Other multi-turn integration cases took 22–23 seconds. No query or score assertion failed. Set only the PVR-0024 scenario’s overall test allowance to 60 seconds. Keep the real turns, actors, exact entitlement checks, post-turn reread and all individual waits. Confirm the test independently, rerun the complete hosted coverage workflow and preserve the underlying game requirements.

## 23 · Independent review of hosted transport scoring timeout

Reviewed `e64efbd00c8bcecb702fb7178f44667a9cdae27b`. The hosted evidence records the same authenticated multi-hauler scenario passing in 9.085 seconds in the preceding run and hitting Vitest’s 15-second cumulative limit at 15.128 seconds in the failing run. Neighboring successful multi-turn cases also ran longer in that job. The log reports the overall timeout and does not identify a failed operation or score assertion.

The commit sets a 60-second budget for PVR-0024 alone. Its setup, two participants, ordinary mining and cargo handoff, actual worker turns, exact public score assertions for both players and repeat read on the next turn are identical to the accepted test. The two stored transport fractions sum to exactly two points for the two delivered metals. The shared tests still cover the independent one-point metal and six-point alloy pools, component hauling plus four times the alloy’s own legs, zero-distance fallback and ranking precision.

On the repair revision I independently ran PVR-0024, the adjacent real 25/24 finishing-turn case PVR-0028, and the eight transport-scoring and final-standings tests. All ten passed. The original independent multiplayer supply-chain, exact tie and overshoot evidence still applies. No open review findings. The republished hosted coverage result is a separate check.

## 23 · Independent recheck after the hosted coverage timeout

Verified `e64efbd00c8bcecb702fb7178f44667a9cdae27b`. The repair changes only the real-turn scenario’s total allowance to 60 seconds. The only other package change since the integrated acceptance candidate is the colony ship scenario’s earlier allowance. Both retain all original actions and assertions. The focused PVR-0024 scenario passed under V8 coverage in 5.643 seconds. It moved and handed off actual cargo, checked both authenticated participants’ exact fractional awards and found those awards unchanged on the next turn.

- **Individual award pools.** In saved game 289, the public 16-leg metal showed Alice hauling 28.12203755069497 LY and Bob hauling 12.421049704438872 LY. Opening the item showed their shares of 0.69 and 0.31. An independent rational calculation from the delivered histories matched the exact fractions returned by the API. Six shared scoring checks also passed, including stamped zero-distance deliveries, unproven inventory and equal decimal weights recorded in different leg orders.
- **Alloy weighting.** A new three-player PostgreSQL game replayed 25 turns through the authenticated APIs and the production worker. Alice carried each of the four metals 1 LY, Charlie refined them and Bob carried the alloy 2 LY. The first delivery awarded Alice 2, Bob 4 and Charlie 0 transport points. Two fresh Chromium sessions opened the delivered alloy from saved game 377 and reconciled the source IDs, distances and both haulers’ awards. Game 322 independently retained a positive transport share below 10⁻¹⁹⁰.
- **Public settlement and overshoot.** The new replay forced the simultaneous turn-100 deliveries to roll back while three participants could still read 24/36. Retry settled two alloys and two raw metals once, yielding 38/36. Terminal transport totals were 18, 20 and 0, with overall ranks first, first and third. Both browser sessions independently matched those totals to all eight saved Sun items in game 377. There was no turn 101 or further scoring.

All three local criteria and four assigned rules passed. The fresh campaign used controlled geography and a turn-76 starting calendar. Players mined, refined, transported and delivered the inventory through normal orders. Chromium passed six checks including authentication in 17.8 seconds. Local coverage, the replay and Chromium exited successfully. The hosted coverage outcome is tracked separately.

## 23 · Hosted score scenario recheck

Hosted backend coverage on `87e736e6` passed 179 of 180 cases. PVR-0024 reached its 15-second overall limit after 15.128 seconds. The same scenario had passed on the preceding hosted run in 9.085 seconds. The timeout report contained no failed score assertion or query error.

Commit `e64efbd00c8bcecb702fb7178f44667a9cdae27b` sets a 60-second overall limit for this single authenticated multi-hauler scenario. Its ordinary worker turns, both participant reads, exact rational amounts and subsequent-turn reread remain intact. The full backend coverage run with two workers passed 180 of 180 tests across 35 files. Coverage measured 89.11% of lines and 86.84% of branches. The verifier's instrumented run passed in 5.643 seconds. Independent Chromium and PostgreSQL checks confirmed the saved score shares, all finishing deliveries, settlement retry and tied first-place standings. Review and verification cleared this commit.

## Final audit after the transport coverage follow-up

Independent review and verification cleared `e64efbd00c8bcecb702fb7178f44667a9cdae27b`. The complete backend coverage run passed 180/180. The verifier repeated the exact scoring calculation, authenticated browser inspection, finishing-turn rollback and retry with all three players. All three transport criteria passed. Compared with the integrated candidate, the two package changes give the colony-ship browser scenario and multi-hauler coverage scenario their own time allowances. Their assertions and the game runtime are identical.

The final checklist covers 28 increments and 35 distinct increment-specific commits, consisting of 33 original implementation commits and two test-only follow-ups. The previous hosted run passed all 47 Chromium cases. Hosted runs for the final head are visible on the draft. The outstanding human review concerns are CodeScene’s cross-increment maintainability findings, balance across other galaxies and player strategies, and the compatibility decisions for incomplete historical records. The mutation dispositions and development reload diagnostic are documented above.

## CodeScene remediation and PR handoff

The user authorized the cross-increment maintainability work identified during the handoff and requested a green draft. At the starting head 0a3956c2, the CodeScene check reported 65 annotations. The agents traced 27 to 14 backend files, 22 to 15 frontend files and 16 to 12 shared files. Preserve the accepted behavior, tests and existing thresholds while addressing the reported complexity, nesting and duplication. Use the hosted analysis as the measurement of record. Each package will be reviewed by an agent who did not implement its changes. Rerun relevant behavioral, mutation, browser and hosted checks.

Once the checks pass, summarize the completed prototype and maintenance work in the draft description. Count additions and deletions from the PR merge base through its verified head. Show production code, test code, non-SQL migration material, SQL migrations and documentation across frontend, backend and the individual shared modules. Identify generated and repository-support material explicitly so the breakdown can be reconciled with Git. The human retains the merge decision.

## PR line-count clarification

The user clarified that SQL is the only migration-code category requested. Count the changed SQL files under SQL migrations. Report Drizzle’s generated JSON snapshots and journal as metadata so the line totals reconcile with the PR while keeping generated metadata separate from production, test and SQL code. Keep the frontend, backend and shared-module breakdown.

## PR line-count grouping for Drizzle

The user requested a single SQL migration category that includes the full Drizzle migration tree and the separate handrolled migrations. Count the SQL, generated snapshots, journal and packaged migration copies together in the backend SQL migration total. Explain the generated share underneath the table. Ordinary runtime query code remains associated with its application module.

## First CodeScene remediation pass

The backend team separated authenticated planning and cancellation, turn snapshot reads, lobby projection and integration-test setup into commits `bc113545`, `40975e1d`, `8dea5054` and `66f7fbc1`. Shared commit `a449b11c` addressed all 16 original shared annotations. The 95 shared tests passed. All six additional turn-resolution mutants were detected and the remaining survivor counts matched the previously reviewed results. Frontend commit `1c2709fc` separated galaxy drawing and selection work and simplified ship, colony and browser scenarios. Local component, Storybook, type and lint checks passed. Cross-package reviewers own the independent checks, and the hosted analysis will measure this candidate against the existing thresholds.

## First remediation pass · Independent clearance

The backend snapshot and planning refactors passed independent inspection, authenticated integration and PostgreSQL contention checks. The independent shared verifier compared 512 turn results and 24 complete seeded galaxies with the accepted runtime. Frontend review passed the component and production Storybook checks. At `1c2709fc`, native Chromium passed all 47 maintained cases and a separate three-player campaign. Game 424 used normal controls through a 38/36 finish, with standings of 32, 32 and 12. Publish this candidate for measurement by the unchanged hosted CodeScene rules.

## Hosted CodeScene measurement after the first pass

At `ed0b4eb3`, CodeScene passed its hotspot and critical-nesting gates. No shared file had an outstanding finding. The remaining actionable annotations cover one backend planning method and five frontend files. CodeScene also recorded a positive backend change. Focus the next pass on the five new-file score failures and six files with advisory findings, which overlap. Preserve each route, control and plan transition during the revisions.

## Second CodeScene remediation pass

At the preceding hosted head, all Actions jobs and Codecov passed, including 47 Chromium and 180 backend cases. CodeScene cleared the three declining hotspots, critical complexity gate and every shared finding. Backend commit `082a0ee8` simplified movement destination selection. Frontend commit `30438d54` separated fleet selection, the system-map layer, colony inventory and cargo-panel states. Independent review passed the movement entry points and 108 component cases. All 48 native browser cases passed at `30438d54`, including a fresh three-player match that ended at 38/36 on turn 100. Repeat the hosted analysis of the remaining gates.

## Hosted CodeScene measurement after the second pass

CodeScene passed five of six gates on `bc031d67`. The backend and all shared modules cleared their actionable findings. The remaining advisory was the `GalaxyPage` function at cyclomatic complexity 10. Move camera transition lifecycle responsibilities into their own hook while preserving selection, pan and zoom state, return navigation and the public swarm shortcut. Repeat native navigation and independent review before the next hosted check.

## CodeScene acceptance and draft handoff

Commit `58bf097d282b0c282145de1e456bd44666febd8d` isolated the selected star system's exit transition. The independent browser verifier exercised keyboard and pointer selection, camera return, zoom and reset, public swarm navigation, the saved pre-Sol fallback and two-player visibility. All seven focused native checks passed. The production changes retained the previously verified 47-case Chromium suite and 25-turn multiplayer campaign.

Hosted CodeScene passed all six gates at the existing thresholds. The sole annotation records improved complexity in the lobby projection. The 65 original annotations have no remaining actionable findings. Every other hosted check passed, including 47/47 Chromium, 180/180 backend, 108/108 frontend interactions, shared tests and both mutation suites. No quality threshold, suppression or analysis exclusion was changed. This supersedes the earlier open CodeScene disposition. The economy and historical compatibility decisions remain available for human review.

The PR description provides additions and deletions from its merge base, broken down by purpose and package or shared module. SQL migration includes the Drizzle schema, the full generated migration tree with snapshots and journal, and the handrolled migration scripts. Both independent audit paths reconciled with Git's totals. The existing draft is the handoff for the human merge decision.

## Migration cleanup decision

The user authorized discarding the experiment worktree database and regenerating the Drizzle history with pnpm db:nuke. Remove the nine data backfills that only transform older saved rows. Keep the turn-state notification trigger and any schema objects required after a fresh rebuild. Retire DB-0002, DB-0003 and DB-0004, whose preconditions specifically demand an upgrade of old data. Preserve fresh starting grants, transport identity across restarts, settlement and final score cutoffs through their existing gameplay requirements. Keep stable requirement IDs and the existing guidance. Verify the isolation, schema equivalence and player entry points before the draft push.

## Migration cleanup acceptance

Commit `aaee07b6e646fdca54720d69ad184434a0ae13e6` removed the nine legacy-data backfills and their generated history. The requested `pnpm db:nuke` ran on the isolated worktree database, regenerated the baseline and reseeded four sample lobbies. The default Windows command shell lacked `rm`, so the implementer reran the repository command using Git Bash as pnpm's script shell for that invocation. The journal now contains the initial schema and the permanent turn-state notification migration. This baseline is intended for an empty or reset database.

Independent review compared all 423 catalog entries, including the named definitions of 154 columns in 21 tables, 218 constraints, 37 indexes, nine enums, a sequence, a notification function and three triggers. Four tables differ in physical column order. Application entry points use named columns. The fresh-game initialization and transaction-lock code are unchanged. Only the three retired data-upgrade requirements and their tests were removed. The archived terminal-view test remains.

Backend coverage passed 177/177 and tooling passed 235/235. A separate database connection received the expected notifications on committed readiness changes. Two application starts retained the same migration journal. A fresh solo match finished on turn 15, and a three-player match finished at 38/36 with scores of 32, 32 and 12. Saved scores and shipment histories reopened after restart. The PR's SQL migration and schema category now contains five changed files, with 4,473 additions and 353 deletions against the PR base. The previous populated-upgrade demonstrations above remain a historical account of the experiment.

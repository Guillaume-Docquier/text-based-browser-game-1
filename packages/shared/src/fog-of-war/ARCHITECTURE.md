# Fog of War

The fog of war module has a single entry point, [`computeFogOfWarUpdates`](computeFogOfWarUpdates.ts).

The entry point is deterministic and pure. It takes the game state and this turn's ship movements and computes everything each player can see. The fog of war updates are designed so you can accumulate observations without having to invalidate older observations.

## Behavioral requirements

This module defines behavioral requirements for its entry point. Every change to the module should include a change in those requirements, with tests covering them.

## Input assumptions

Callers must supply a consistent game state and valid ship movements. Fog of War assumes these inputs are valid. Assertions catch some violations during computation. Invalid inputs can cause the function to throw or return incorrect updates.

- The game has at least one player. Player and entity IDs are unique within their respective collections.
- Every ship and every owned planet references a player in the game. Unowned planets provide no scan coverage. Each building belongs to a planet in the game.
- Each movement references a ship in the supplied state and describes the segment it traveled to its current position. At game start, the movement list is empty.

## Algorithm

A naive implementation checks every target against each player's scanners and every body against that player's movements. This repeats distance checks even when targets are far away.

Index the targets once. Scan from owned planets and ships at their current positions, then survey stars and planets along ship paths. Record the players who found each target. Walk the original arrays once more to produce the updates in input order.

## Optimization techniques

### Use one spatial index for all players

- Store stars, planets and ships consecutively. The index identifies both the coordinates and the output object. The first ship index separates bodies from ships.
- Store coordinates in two `Float64Array` buffers. Use `Int32Array` buffers for indices and masks. This avoids object allocation per grid entry and keeps double precision for distances.
- Include zero in the bounds of each axis. Set the cell side in light-years to `max(1, spanX / 128, spanY / 128)`. This limits grid allocation for large maps. Floor the scaled coordinates and subtract the floored minimum on each axis, including for negative positions.
- Store the first target index per cell and a next index per target. Use `-1` for the end of a list. Insert in reverse order at the head so every body's index precedes every ship's index in the same cell.
- Visit only cells in the bounding box of the point or segment expanded by the scan range. Clamp the box to the grid. The box selects candidates. A distance check decides which targets qualify.

### Avoid repeated work for overlapping scans

- Assign bit `1 << i` to player index `i` and map owner IDs to bits. Look up the owner's range once per source. Reuse the ship's bit and range for its movements.
- Keep a visible mask per target and a surveyed mask per body. Skip distance checks for targets already found for that player in the current pass.
- Keep a completion mask per cell. Empty cells start at `-1` (all bits set). Set a player's bit only after every relevant target has been found. One miss must keep the cell open to another source.
- Finish all scans before surveys. Visibility takes precedence, so a survey skips bodies already visible or surveyed by that player. A complete scan cell stays complete. Mark ship-only cells complete for everyone and stop each remaining list at the first ship.

### Keep the range boundary inclusive

- Expand the candidate box radius by a factor of `1 + 8 * Number.EPSILON` to avoid dropping candidates at cell boundaries. Use the original range for the final decision.
- For a scan, compare squared distance with squared range. Within a relative margin of `8 * Number.EPSILON` around the squared range, use `Math.hypot(dx, dy) <= range` to preserve rounding at the boundary.
- For a movement, compute the direction, length and squared length once. Project the offset from the start onto the direction with a dot product. At or beyond either end, use the distance to that endpoint. Test the start first so zero-length movements avoid division by zero.
- For an interior projection, divide the absolute 2D cross product of direction and offset by the segment length. Compare to the range with `<=`.

### Allocate observations only for recipients

- Group buildings by planet once. Skip unobserved bodies. Create at most two observations per body at the game state's turn, one visible and one surveyed. Share each object among its recipients.
- Iterate only set bits. Isolate the lowest bit with `mask & -mask`, get its player index with `31 - Math.clz32(bit)`, then clear it with `mask &= mask - 1`. This costs one iteration per output entry.

## Assumptions to revisit when rules change

- [Games have at most 16 seats](../domain/games/GameConfiguration.ts). JavaScript bitwise operations use 32 bits. Player index 32 would reuse bit zero. Use multiple masks or process batches before exceeding 32 players.
- Each owned planet and ship has a positive scan range for its owner. Other players receive no coverage from that source. Shared vision or viewer-specific ranges require changing source selection and cell completion.
- Each survey uses the ship's current owner and scan range along a straight segment. Curved paths need multiple segments or different geometry.
- Bodies stay fixed during a movement. Surveys reveal bodies only. Ship visibility depends on current positions. Changing these rules affects pass order, target layout and which cells can be skipped.
- Observations and building lists are read-only and contain the same data for every recipient with the same visibility. Viewer-specific fields require separate snapshots.
- Coordinates and ranges are finite, in light-years, at game scale. Target indices fit in signed 32-bit integers.
- The [current galaxy](../galaxy-creation/GalaxyCreationSettings.ts) is 100 light-years across. Short movements and local scans usually visit few cells. Dense clusters, long diagonal paths or much larger ranges can make candidate checks approach sources times targets. Recheck cell size and candidate counts if the map or fleet distribution changes.

## Measuring changes

Run `pnpm bench:fow` from the repository root to print timings or `pnpm bench:fow:write` to refresh [PERFORMANCE.md](PERFORMANCE.md). The pre-commit hook refreshes the report for staged TypeScript changes in this module. Compare runs on the same machine. The timings are informational.

The [benchmarks](benchmarks/) generate five seeded galaxies with 16 players. They time only the computation. Early game and Late game represent expected play. Stress test measures a fleet well above expected play.

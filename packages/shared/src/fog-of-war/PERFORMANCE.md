# Fog of War performance

Milliseconds per call to `computeFogOfWarUpdates` for all 16 players. P95 uses the nearest rank. Lower times are faster.

| Scenario    | Owned planets | Ships | Movements | Samples |   Min | Median | Average |   P95 |   Max |
| :---------- | ------------: | ----: | --------: | ------: | ----: | -----: | ------: | ----: | ----: |
| Early game  |            20 |    20 |        20 |      40 | 0.158 |  0.215 |   0.224 | 0.302 | 0.337 |
| Late game   |           200 |   500 |       300 |      40 | 0.551 |  0.613 |   0.638 | 0.733 | 0.861 |
| Stress test |          1000 |  5000 |      3000 |      40 | 3.213 |  3.417 |   3.573 | 4.274 | 5.297 |

## Workload

Five galaxies from `createGalaxy` with the default settings. Each player expands from their home planet. Each owned planet has two buildings. Early game uses transports on their first step. Late game and Stress test use mixed fleets at different points in their trips.

| Seed | Stars | Planets |
| ---: | ----: | ------: |
| 1234 |   710 |    3610 |
| 2345 |   726 |    3740 |
| 3456 |   732 |    3701 |
| 4567 |   699 |    3477 |
| 5678 |   747 |    3750 |

Vitest runs eight rounds after warmup, rotating the seed and scenario order. Galaxy generation, setup and result checks are outside the timed calls.

Node v26.15.0 on win32 x64, 13th Gen Intel(R) Core(TM) i7-13700K.

Run `pnpm bench:fow` to print the report or `pnpm bench:fow:write` to update this file.

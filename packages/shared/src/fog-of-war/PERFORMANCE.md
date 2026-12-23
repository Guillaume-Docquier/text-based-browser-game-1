# Fog of War performance

Milliseconds per call to `computeFogOfWarUpdates` for all 16 players. P95 uses the nearest rank. Lower times are faster.

| Scenario    | Owned planets | Ships | Movements | Samples |   Min | Median | Average |   P95 |   Max |
| :---------- | ------------: | ----: | --------: | ------: | ----: | -----: | ------: | ----: | ----: |
| Early game  |            20 |    20 |        20 |      40 | 0.156 |  0.216 |   0.229 | 0.301 | 0.396 |
| Late game   |           200 |   500 |       300 |      40 | 0.553 |  0.618 |   0.634 | 0.768 | 0.819 |
| Stress test |          1000 |  5000 |      3000 |      40 | 3.174 |  3.377 |   3.534 | 4.338 | 5.161 |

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

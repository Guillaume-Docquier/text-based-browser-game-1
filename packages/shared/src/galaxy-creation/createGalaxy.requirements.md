# `createGalaxy` requirements

Next ID number: 0117

## Prefixes

| ID   | Stands for                    |
| ---- | ----------------------------- |
| CORD | Coordinates.                  |
| GC   | Galaxy Creation, this module. |
| HOME | Home Planets.                 |
| PLNT | Planets.                      |
| SOL  | The Sol system.               |
| STAR | Stars.                        |
| SYS  | Star systems.                 |

## Requirements

| ID           | Requirement                                                                                                                                                                 |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GC-0001      | When the player list is empty, every planet in the returned galaxy is unowned.                                                                                              |
| GC-0006      | With the standard settings, the galaxy contains 500 through 1,000 systems, inclusive.                                                                                       |
| GC-0007      | Within a single game, every star and every planet has a distinct ID. This includes star-to-planet comparisons. IDs may repeat across games.                                 |
| GC-0059      | The same galaxy settings, player IDs, and initial random-generator state produce the same complete galaxy.                                                                  |
| GC-0062      | With the standard settings, at least 80% of the sectors in the returned galaxy contain at least one system.                                                                 |
| GC-CORD-0011 | A star’s coordinates have the form `SECTOR:SYSTEM`.                                                                                                                         |
| GC-CORD-0012 | The `SECTOR` component is a two-digit decimal number from `00` through `99`, with a leading zero for values below 10.                                                       |
| GC-CORD-0013 | The `SYSTEM` component is a two-digit decimal number from `00` through `99`, with a leading zero for values below 10.                                                       |
| GC-CORD-0014 | The galaxy map is divided into 10 equal rows and 10 equal columns of sectors.                                                                                               |
| GC-CORD-0015 | The first `SECTOR` digit is the row containing the star’s `y` position. Rows are numbered from 0 in order of increasing `y`.                                                |
| GC-CORD-0016 | The second `SECTOR` digit is the column containing the star’s `x` position. Columns are numbered from 0 in order of increasing `x`.                                         |
| GC-CORD-0017 | Each sector is divided into 10 rows and 10 columns of one-light-year cells.                                                                                                 |
| GC-CORD-0018 | The first `SYSTEM` digit is the row containing the star’s `y` position within its sector. Rows are numbered from 0 in order of increasing `y` within each sector.           |
| GC-CORD-0019 | The second `SYSTEM` digit is the column containing the star’s `x` position within its sector. Columns are numbered from 0 in order of increasing `x` within each sector.    |
| GC-CORD-0020 | Each sector and cell includes its lower `x` and `y` boundaries and excludes its upper `x` and `y` boundaries.                                                               |
| GC-CORD-0021 | A planet’s coordinates have the form `SECTOR:SYSTEM:ORBIT`.                                                                                                                 |
| GC-CORD-0022 | Each planet’s `SECTOR` component equals its star’s `SECTOR` component.                                                                                                      |
| GC-CORD-0023 | Each planet’s `SYSTEM` component equals its star’s `SYSTEM` component.                                                                                                      |
| GC-CORD-0024 | Each planet’s position `(x, y)` lies within the sector identified by its `SECTOR` component.                                                                                |
| GC-CORD-0025 | Each planet’s position `(x, y)` lies within the one-light-year cell identified by its `SECTOR` and `SYSTEM` components.                                                     |
| GC-CORD-0027 | The `ORBIT` component is a two-digit decimal number from `00` through `50`, inclusive, with a leading zero for values below 10.                                             |
| GC-CORD-0028 | The numeric value of `ORBIT` equals the distance between the planet’s position and its star’s position, measured in astronomical units and rounded to the nearest whole AU. |
| GC-HOME-0063 | No two Home Planets share a star system.                                                                                                                                    |
| GC-HOME-0064 | The straight-line distance from each Home Planet System to Sol is 10–15 light-years, inclusive.                                                                             |
| GC-HOME-0065 | Every Home Planet is of Medium size.                                                                                                                                        |
| GC-HOME-0066 | Every Home Planet has an Oceanic biome.                                                                                                                                     |
| GC-HOME-0067 | Every Home Planet has 5 area.                                                                                                                                               |
| GC-HOME-0068 | Every Home Planet has 15 maximum population.                                                                                                                                |
| GC-HOME-0069 | Every Home Planet has 3 fertility.                                                                                                                                          |
| GC-HOME-0070 | Every Home Planet has 2 metal.                                                                                                                                              |
| GC-HOME-0071 | Every Home Planet has 2 fuel.                                                                                                                                               |
| GC-HOME-0072 | Every Home Planet has 2 energy.                                                                                                                                             |
| GC-HOME-0111 | Every Home Planet has the `HOME` planet preset.                                                                                                                             |
| GC-PLNT-0003 | With the standard galaxy settings and 1 through 16 distinct players, each supplied player owns exactly one planet.                                                          |
| GC-PLNT-0005 | Every planet other than the supplied players’ Home Planets is unowned.                                                                                                      |
| GC-PLNT-0026 | Each planet’s `x` and `y` positions are greater than or equal to zero and less than the configured galaxy diameter.                                                         |
| GC-PLNT-0029 | A generated planet name contains 1 through 36 characters, inclusive.                                                                                                        |
| GC-PLNT-0030 | A generated planet name has no leading or trailing whitespace.                                                                                                              |
| GC-PLNT-0031 | A generated planet name contains no null character.                                                                                                                         |
| GC-PLNT-0035 | Each planet has one of the following biomes: Gas, Oceanic, Metallic, Frozen, and Volcanic.                                                                                  |
| GC-PLNT-0036 | An Oceanic planet’s fertility is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.                                             |
| GC-PLNT-0037 | An Oceanic planet’s metal is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.                                                 |
| GC-PLNT-0038 | An Oceanic planet’s fuel is an integer from 1 through 3, inclusive. The generator can produce every integer in this range.                                                  |
| GC-PLNT-0039 | An Oceanic planet’s energy is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.                                                |
| GC-PLNT-0040 | A Metallic planet’s fertility is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.                                             |
| GC-PLNT-0041 | A Metallic planet’s metal is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.                                                 |
| GC-PLNT-0042 | A Metallic planet’s fuel is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.                                                  |
| GC-PLNT-0043 | A Metallic planet’s energy is an integer from 1 through 3, inclusive. The generator can produce every integer in this range.                                                |
| GC-PLNT-0044 | A Frozen planet’s fertility is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.                                               |
| GC-PLNT-0045 | A Frozen planet’s metal is an integer from 1 through 3, inclusive. The generator can produce every integer in this range.                                                   |
| GC-PLNT-0046 | A Frozen planet’s fuel is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.                                                    |
| GC-PLNT-0047 | A Frozen planet’s energy is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.                                                  |
| GC-PLNT-0048 | A Volcanic planet’s fertility is an integer from 2 through 3, inclusive. The generator can produce every integer in this range.                                             |
| GC-PLNT-0049 | A Volcanic planet’s metal is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.                                                 |
| GC-PLNT-0050 | A Volcanic planet’s fuel is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.                                                  |
| GC-PLNT-0051 | A Volcanic planet’s energy is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.                                                |
| GC-PLNT-0052 | Each planet has one of three sizes. The possible sizes are Small, Medium, and Large.                                                                                        |
| GC-PLNT-0053 | A Small planet’s area is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.                                                     |
| GC-PLNT-0054 | A Small planet’s maximum population is an integer from 5 through 10, inclusive. The generator can produce every integer in this range.                                      |
| GC-PLNT-0055 | A Medium planet’s area is an integer from 4 through 7, inclusive. The generator can produce every integer in this range.                                                    |
| GC-PLNT-0056 | A Medium planet’s maximum population is an integer from 10 through 20, inclusive. The generator can produce every integer in this range.                                    |
| GC-PLNT-0057 | A Large planet’s area is an integer from 7 through 11, inclusive. The generator can produce every integer in this range.                                                    |
| GC-PLNT-0058 | A Large planet’s maximum population is an integer from 20 through 35, inclusive. The generator can produce every integer in this range.                                     |
| GC-PLNT-0112 | Every planet outside the Sol system other than a Home Planet has the `NONE` planet preset.                                                                                  |
| GC-PLNT-0113 | A Gas planet's fertility is 0.                                                                                                                                              |
| GC-PLNT-0114 | A Gas planet's metal is 0.                                                                                                                                                  |
| GC-PLNT-0115 | A Gas planet's fuel is 0.                                                                                                                                                   |
| GC-PLNT-0116 | A Gas planet's energy is 0.                                                                                                                                                 |
| GC-SOL-0073  | There is 1 special Sol system in the galaxy.                                                                                                                                |
| GC-SOL-0074  | The Sol system's star is called Sol.                                                                                                                                        |
| GC-SOL-0075  | Sol is within 5-7 LY of the galaxy center, inclusive.                                                                                                                       |
| GC-SOL-0076  | The star Sol has the `SOL` star preset.                                                                                                                                     |
| GC-SOL-0077  | The Sol system contains 8 planets: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune.                                                                        |
| GC-SOL-0078  | Mercury is of Small size.                                                                                                                                                   |
| GC-SOL-0079  | Mercury has a Metallic biome.                                                                                                                                               |
| GC-SOL-0080  | Mercury is 5 AU from Sol.                                                                                                                                                   |
| GC-SOL-0081  | Mercury has the `MERCURY` planet preset.                                                                                                                                    |
| GC-SOL-0082  | Venus is of Small size.                                                                                                                                                     |
| GC-SOL-0083  | Venus has a Volcanic biome.                                                                                                                                                 |
| GC-SOL-0084  | Venus is 10 AU from Sol.                                                                                                                                                    |
| GC-SOL-0085  | Venus has the `VENUS` planet preset.                                                                                                                                        |
| GC-SOL-0086  | Earth is of Small size.                                                                                                                                                     |
| GC-SOL-0087  | Earth has an Oceanic biome.                                                                                                                                                 |
| GC-SOL-0088  | Earth is 15 AU from Sol.                                                                                                                                                    |
| GC-SOL-0089  | Earth has the `EARTH` planet preset.                                                                                                                                        |
| GC-SOL-0090  | Mars is of Small size.                                                                                                                                                      |
| GC-SOL-0091  | Mars has a Volcanic biome.                                                                                                                                                  |
| GC-SOL-0092  | Mars is 20 AU from Sol.                                                                                                                                                     |
| GC-SOL-0093  | Mars has the `MARS` planet preset.                                                                                                                                          |
| GC-SOL-0094  | Jupiter is of Large size.                                                                                                                                                   |
| GC-SOL-0095  | Jupiter has a Gas biome.                                                                                                                                                    |
| GC-SOL-0096  | Jupiter is 25 AU from Sol.                                                                                                                                                  |
| GC-SOL-0097  | Jupiter has the `JUPITER` planet preset.                                                                                                                                    |
| GC-SOL-0098  | Saturn is of Large size.                                                                                                                                                    |
| GC-SOL-0099  | Saturn has a Gas biome.                                                                                                                                                     |
| GC-SOL-0100  | Saturn is 30 AU from Sol.                                                                                                                                                   |
| GC-SOL-0101  | Saturn has the `SATURN` planet preset.                                                                                                                                      |
| GC-SOL-0102  | Uranus is of Medium size.                                                                                                                                                   |
| GC-SOL-0103  | Uranus has an Frozen biome.                                                                                                                                                 |
| GC-SOL-0104  | Uranus is 35 AU from Sol.                                                                                                                                                   |
| GC-SOL-0105  | Uranus has the `URANUS` planet preset.                                                                                                                                      |
| GC-SOL-0106  | Neptune is of Medium size.                                                                                                                                                  |
| GC-SOL-0107  | Neptune has an Frozen biome.                                                                                                                                                |
| GC-SOL-0108  | Neptune is 50 AU from Sol.                                                                                                                                                  |
| GC-SOL-0109  | Neptune has the `NEPTUNE` planet preset.                                                                                                                                    |
| GC-STAR-0032 | A generated star name contains 1 through 36 characters, inclusive.                                                                                                          |
| GC-STAR-0033 | A generated star name has no leading or trailing whitespace.                                                                                                                |
| GC-STAR-0034 | A generated star name contains no null character.                                                                                                                           |
| GC-STAR-0110 | Every star other than Sol has the `NONE` star preset.                                                                                                                       |
| GC-SYS-0002  | Each system in the returned galaxy occupies a distinct one-light-year grid cell.                                                                                            |
| GC-SYS-0004  | Each system has x and y coordinates greater than or equal to zero and less than the configured galaxy diameter.                                                             |
| GC-SYS-0008  | Each system contains exactly one star.                                                                                                                                      |
| GC-SYS-0009  | Each system other than Sol contains between 3 and 7 planets, inclusive.                                                                                                     |
| GC-SYS-0010  | No two planets in the same system occupy the same orbit.                                                                                                                    |

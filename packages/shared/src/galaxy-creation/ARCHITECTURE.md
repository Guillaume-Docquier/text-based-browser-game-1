# Galaxy Creation

The galaxy creation module has a single entry point, [`createGalaxy`](createGalaxy.ts).

The entry point is deterministic and pure.

## Generation pipeline

1. The [topology generator](topology/galaxyTopologyGenerator.ts) generates the structure of the galaxy.
2. [Sol placement](sol/placeSol.ts) reserves an existing system or adds one near the galaxy center.
3. The [home system placement](home-planets/addMissingHomeSystems.ts) adds only the systems needed to give each player a distinct home system near Sol.
4. The [attributes generator](attributes/generateGalaxyAttributes.ts) gives each star and planet its attributes.
5. The [Sol generator](sol/generateSolSystem.ts) names the star and creates its eight planets.
6. The [home planet generator](home-planets/generateHomePlanets.ts) assigns one existing planet to each player and sets its starting attributes. It clears metal production and deposits throughout each selected system.

All passes use the same seeded random generator. The last step always returns the playable galaxy.

Keep the sequence explicit in `createGalaxy`. Each step takes the data it needs and returns its result without calling another pipeline step. Aim for steps that don't share responsibilities are where reasonable. This lets us add or remove steps as the game changes. For example, removing home system placement and home planet assignment would leave attribute generation unchanged.

Step code should always be in a directory, never at the root of `galaxy-creation`.

## Behavioral requirements

This module defines behavioral requirements for its entry point. Every change to the module should include a change in those requirements, with tests covering them.

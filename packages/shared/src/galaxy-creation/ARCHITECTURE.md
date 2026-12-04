# Galaxy Creation

The galaxy creation module has a single entry point, [`createGalaxy`](createGalaxy.ts).

The entry point is deterministic and pure.

## Generation pipeline

1. The [topology generator](topology/galaxyTopologyGenerator.ts) generates the structure of the galaxy.
2. [Home system placement](home-planets/homeSystems.ts) adds only the systems needed to give each player a distinct system 10–15 light-years from the center.
3. The [attributes generator](attributes/generateGalaxyAttributes.ts) gives each star and planet its attributes.
4. The [home planet generator](home-planets/generateHomePlanets.ts) assigns one existing planet to each player and sets its starting attributes.

All passes use the same seeded random generator. The last step always returns the playable galaxy.

Keep the sequence explicit in `createGalaxy`. Each step takes the data it needs and returns its result without calling another pipeline step. Steps can share lower-level generators. This lets us add or remove steps as the game changes. For example, removing home system placement and home planet assignment would leave attribute generation unchanged.

## Behavioral requirements

This module defines behavioral requirements for its entry point. Every change to the module should include a change in those requirements, with tests covering them.

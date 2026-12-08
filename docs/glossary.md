# Glossary

These are terms and their meaning in the context of this app.

| Term               | Description                                                                                                                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User               | An entity that owns an account, most likely a human. Each user is only allowed to have 1 account.                                                                                                  |
| Account            | All the data that identifies and is tied to a user in the system. Users are referenced by their account id.                                                                                        |
| Player             | A player is an instance of an account in a game. An account can participate in multiple games, and so can have multiple players. However, an account can only be a single player in the same game. |
| Credits            | Whole units of currency that a player can spend anywhere in a game. Available credits are the turn-start balance minus costs committed to pending orders.                                          |
| Metal Production   | The extraction rate of a planet with a metal deposit.                                                                                                                                              |
| Metal Deposit      | The units of metal remaining underground on a planet.                                                                                                                                              |
| Planet Preset      | A planet classification for planets that have special identities, set of attributes or style.                                                                                                      |
| Star Preset        | A star classification for stars that have special identities, set of attributes or style.                                                                                                          |
| Sol                | The Solar system's star, where the Dyson swarm is getting built.                                                                                                                                   |
| Home Planet        | The Planet assigned to a Player when a game starts.                                                                                                                                                |
| Surface Area       | A numbered hex on a planet that can hold one building. Area 1 is the center hex.                                                                                                                   |
| Building           | A structure with an ID that occupies one surface area on a planet. Its Building Details describe the kind of structure.                                                                            |
| Building Details   | The building type and any fields specific to that type.                                                                                                                                            |
| Command Center     | The starting building on each planet occupying area 1. It allows 1 construction per turn on the planet.                                                                                            |
| Game               | A match with one identity throughout creation, its lobby, active play, and completion.                                                                                                             |
| Game Listing       | A public overview of a game, including its status, player count, and the requesting account's membership.                                                                                          |
| Game Details       | Public game information, including configuration, players, lifecycle information, and the requesting player's available operations.                                                                |
| Game Configuration | The settings chosen when creating a game, including its name, seats, turn interval and optional map seed.                                                                                          |
| Lobby              | The pre-start phase of a game, during which players can join or leave before the creator starts it.                                                                                                |
| Gameplay           | Player-specific game views and operations, including Readiness.                                                                                                                                    |
| Use Case           | An operation-specific backend application class that owns one business operation and its dependencies; a router calls it directly.                                                                 |
| Query              | Client input for a use case that reads data, defined beside the use case and separate from server-authoritative values.                                                                            |
| Command            | Client input for a use case that changes state, defind beside the use case and separate from server-authoritative values.                                                                          |
| Action             | Something a player can do that will affect the game state.                                                                                                                                         |
| Order              | An instruction issued by a Player for a Turn. It contains the order ID, game ID, player ID, turn number, and Order Details.                                                                        |
| Order Details      | The type of instruction and the fields it needs, such as the planet, surface area, and building type for construction.                                                                             |
| Turn               | A timed period that ends early when all players are Ready.                                                                                                                                         |
| Ready              | The internal and gameplay term for a player whose Readiness is set. The UI presents this state as Locked in.                                                                                       |
| Readiness          | A public player state that can be reversed while the Turn is open. When all players are Ready, the Turn ends early.                                                                                |
| Lock in            | The top-bar UI action that sets Readiness and makes the player Ready. The resulting Ready state is shown as Locked in; Cancel clears Readiness while the Turn is open.                             |
| Turn State         | Current turn number, status, deadline and readiness of every player in the game.                                                                                                                   |
| Player View        | The world visible to one player, identified by game and turn.                                                                                                                                      |
| Turn Resolution    | The deterministic computation of game state changes after a Turn ends.                                                                                                                             |

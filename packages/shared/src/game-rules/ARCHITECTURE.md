# Game Rules

The Game Rules module contains all the game's pieces of logic and game balance. They are assembled by the Turn Resolution to resolve turns and by Turn Planning to offer frontend previews.

The main idea is that everything eventually gets reduced to an Effect, which is applied to the GameState. An Order becomes one or more Effects, a building Passive becomes one or more Effects, etc. This allows us to easily define what can be done in the game while keeping each system decoupled. Effects don't know what and how they are produced. This means once we have an effect defined, we can make anything produce that effect and Turn Resolution doesn't need to change.

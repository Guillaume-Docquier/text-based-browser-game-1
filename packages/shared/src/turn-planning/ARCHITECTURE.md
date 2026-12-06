# Turn Planning

Turn Planning takes a player's view of the game state, that player's existing actions and a new action to compute a turn's plan.

A Turn Plan contains the preview data for an action: its cost and its projected effect.

Actions and their Plan are distributed unions so we can pass them as lists of actions and lists of plans.

Turn Planning contains the implementation for most of the game rules. Turn Resolution will use Turn Planning to resolve actions. It's main responsibility will be to decide which actions to resolve in cases of tiebreakers and update the game state.

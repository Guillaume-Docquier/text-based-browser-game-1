# Game Rules

Game Rules defines individual game mechanics and balance.

[Turn Resolution](../turn-resolution/ARCHITECTURE.md) uses these rules to resolve each turn.

[Submission finalizers](orders/submission-finalizers/) validate drafts and assign the order ID and cost. [Cancellation validators](orders/cancellation-validators/) check whether removing an order would invalidate other commitments. Both use the player's committed orders for the current turn.

[Inventory planning](resources/InventoryRules.ts) counts outgoing and incoming resources against the turn-start contents. Only uncommitted resources present at turn start can be sent.

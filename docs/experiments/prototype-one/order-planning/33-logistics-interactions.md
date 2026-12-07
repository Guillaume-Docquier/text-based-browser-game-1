# 33 · Connect the hangar, warehouse and refinery

**Dependencies** · [28 · Warehouse ownership](28-warehouse-ownership.md), [30 · Turn resolution](30-resolve-accepted-orders.md) and [31 · Planet view and credits](31-planet-view-and-credits.md). This task owns the inventory displays and action controls within the established planet layout. [Ownership rules](ARCHITECTURE.md#warehouse-ownership-and-visibility)

## Acceptance

- Populate main's warehouse as one list of visible items. Make viewer-owned, public, available, committed, outgoing and incoming items distinguishable where applicable. Preserve inspection of item history. A hangar manifest and the warehouse show opposite ends of a transfer from the same effect. The renderer can identify a load, unload or refining commitment.
- A selected refinery shows its description and controls in the right pane. Filter the input picker to usable items for that recipe. Selected draft inputs remain removable. Selecting inputs marks them in the warehouse immediately. Switching from refinery A to B discards A's draft and its marks. Accepted commitments remain visible throughout the player's tabs.
- Support selection, private preview, submission and cancellation for loading, unloading, release and refining. Show projected alloy output and incoming unloads while keeping them unavailable for same-turn orders. A public pickup is conditional per item. A visitor can see a visible privately owned item without being able to pick it up.
- A visitor delivering into a colony previews transfer to the colony owner. That owner learns of the delivery at settlement. Home delivery, refining and mine output offer the appropriate ownership choices. A saved mine setting propagates to the player's other tabs, survives rollover and leaves prior inventory intact.
- Deliver to the Sun through the unload interaction. Display settled deliveries and provenance, with pickup unavailable. Verify a real transfer, cancellation, replan and settlement in the UI, including the correct hangar and warehouse after reconnect.

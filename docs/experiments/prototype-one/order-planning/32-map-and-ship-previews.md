# 32 · Draw departure and colonization previews

**Dependencies** · [30 · Turn resolution](30-resolve-accepted-orders.md) and [31 · Planet view and credits](31-planet-view-and-credits.md). This task owns ship and map interaction, travel details and claim previews. [Movement baseline](../issues/09-move-a-ship-between-bodies.md)

## Acceptance

- Select a ship and choose a star or planet, then select a destination and choose a ship. For the same pair, both flows produce the same local quote, departure overlay and first-turn endpoint. Show travel time and exact cost. The route preview must be visible on the relevant map as well as in the inspector. Cover same-system and cross-system travel.
- Keep the turn-start ship position visible and identifiable. Distinguish an unsubmitted departure from an accepted one. Submission and cancellation update the map and HUD together. Leaving the editor clears the draft. A second tab sees only the accepted plan. Hovering and trying destinations cause no request.
- For a ship already underway, show the current position and remaining turns when inspected. Keep the default map clear of automatic next-position overlays. When showing a continuation on deliberate inspection, use the same segment calculation as resolution.
- Show a colony ship's proposed claim as conditional. Preview its consumption, colony ownership and command center on success. Keep another player's pending claim private. Verify that a successful claim matches the preview, the losing ship stays in place, and only next turn's settled colony can issue construction.

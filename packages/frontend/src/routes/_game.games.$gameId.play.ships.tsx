import { createFileRoute } from "@tanstack/react-router"
import { ShipsPage } from "@/features/play/ships/ShipsPage.tsx"

export const Route = createFileRoute("/_game/games/$gameId/play/ships")({
  component: ShipsPage,
})

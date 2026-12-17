import { branded } from "@guillaume-docquier/tools-ts"
import { createFileRoute } from "@tanstack/react-router"
import type { ReactElement } from "react"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { ShipIdSchema } from "shared/domain/world/ships/ShipId.ts"
import { z } from "zod"
import { GalaxyPage } from "@/features/play/galaxy/GalaxyPage.tsx"

const GalaxySearchSchema = z.object({
  bodyId: z.string().exactOptional(),
  shipId: ShipIdSchema.exactOptional(),
  planetId: z
    .string()
    .transform(branded<PlanetId>)
    .exactOptional(),
})

export const Route = createFileRoute("/_game/games/$gameId/play/galaxy")({
  component: GalaxyRoute,
  validateSearch: GalaxySearchSchema,
})

function GalaxyRoute(): ReactElement {
  const { planetId, bodyId, shipId } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <GalaxyPage
      key={bodyId ?? shipId}
      bodyId={bodyId}
      shipId={shipId}
      planetId={planetId}
      onChangePlanet={(id) => {
        void navigate({ search: id === undefined ? {} : { planetId: id } })
      }}
    />
  )
}

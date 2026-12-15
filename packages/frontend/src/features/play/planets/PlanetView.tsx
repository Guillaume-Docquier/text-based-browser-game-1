import type { Building, Planet } from "@api-types"
import { ArrowLeft } from "lucide-react"
import { type ReactElement, useState } from "react"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { Button } from "@/components/button.tsx"
import { PLANET_BIOME_COLORS } from "@/features/play/galaxy/star-system/planetBiomeColors.ts"
import { useCancelOrderAction } from "../actions/useCancelOrderAction.ts"
import { useSubmitOrderAction } from "../actions/useSubmitOrderAction.ts"
import { AreaDetails, type ConstructionActions } from "./AreaDetails.tsx"
import { usePlanetConstruction } from "./construction/usePlanetConstruction.ts"
import { PlanetAttributes } from "./PlanetAttributes.tsx"
import { PlanetSurface } from "./PlanetSurface.tsx"

type PlanetViewProps = { planet: Planet; buildings: readonly Building[]; ownerName: string | undefined; onBack: () => void }

export function OwnedPlanetView(props: PlanetViewProps): ReactElement {
  const submit = useSubmitOrderAction()
  const cancel = useCancelOrderAction()
  return <PlanetView {...props} actions={{ submit, cancel }} />
}

export function PlanetView({
  planet,
  buildings,
  ownerName,
  onBack,
  actions,
}: PlanetViewProps & { actions?: ConstructionActions }): ReactElement {
  const [pinned, setPinned] = useState<number>()
  const [preview, setPreview] = useState<number>()
  const displayed = pinned ?? preview
  const construction = usePlanetConstruction(planet, buildings)

  return (
    <section aria-label="Planet view" className="@container flex min-w-0 flex-1 flex-col overflow-auto bg-background">
      <div className="grid grow gap-px bg-border @3xl:grid-cols-[2fr_5fr_2fr]">
        <PlanetAttributes planet={planet} ownerName={ownerName} capacity={construction.capacity} used={construction.used} />
        <section
          aria-label="Planet surface"
          className="flex min-h-80 flex-col bg-muted p-3"
          style={{
            background: `radial-gradient(ellipse, color-mix(in srgb, ${PLANET_BIOME_COLORS[planet.biome]} 18%, var(--background)), var(--background))`,
          }}
        >
          <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
            <ArrowLeft />
            Back to star system
          </Button>
          <PlanetSurface
            count={planet.area}
            contents={construction.contents}
            selected={pinned}
            onPreview={setPreview}
            onSelect={(area) => {
              setPreview(undefined)
              setPinned(pinned === area ? undefined : area)
            }}
          />
        </section>
        <section aria-label="Area details" aria-live="polite" className="min-h-24 min-w-0 bg-background p-5">
          {displayed !== undefined && (
            <>
              <h2 className="font-heading text-xl font-semibold">Area {displayed}</h2>
              <AreaDetails
                key={displayed}
                area={AreaNumber.create(displayed)}
                planet={planet}
                buildings={buildings}
                construction={construction}
                actions={pinned === undefined ? undefined : actions}
              />
            </>
          )}
        </section>
      </div>
      <div className="grid min-h-32 basis-1/3 grid-cols-2 divide-x border-t">
        {["Hangar", "Warehouse"].map((title) => (
          <section key={title} className="p-5">
            <h2 className="font-heading text-lg font-semibold">{title}</h2>
          </section>
        ))}
      </div>
    </section>
  )
}

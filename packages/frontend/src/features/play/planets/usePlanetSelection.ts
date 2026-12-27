import { useState } from "react"
import type { ResourceId } from "shared/domain/world/resources/ResourceId.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"

export type SelectionControls<Id> = {
  selected: Id | undefined
  onPreview: (id: Id | undefined) => void
  onSelect: (id: Id) => void
}

type SelectionState = {
  displayed: PlanetSelection | undefined
  pinned: boolean
  surface: SelectionControls<number>
  hangar: SelectionControls<ShipId>
  warehouse: SelectionControls<ResourceId>
}

export type PlanetSelection = { kind: "area"; id: number } | { kind: "ship"; id: ShipId } | { kind: "resource"; id: ResourceId }

export function usePlanetSelection(): SelectionState {
  const [pinned, setPinned] = useState<PlanetSelection>()
  const [preview, setPreview] = useState<PlanetSelection>()

  function controls<Id>(selected: Id | undefined, target: (id: Id) => PlanetSelection): SelectionControls<Id> {
    return {
      selected,
      onPreview(id: Id | undefined): void {
        setPreview(id === undefined ? undefined : target(id))
      },
      onSelect(id: Id): void {
        setPreview(undefined)
        setPinned(id === selected ? undefined : target(id))
      },
    }
  }

  const { kind, id } = pinned ?? {}
  return {
    displayed: pinned ?? preview,
    pinned: pinned !== undefined,
    surface: controls(kind === "area" ? id : undefined, (id) => ({ kind: "area", id })),
    hangar: controls(kind === "ship" ? id : undefined, (id) => ({ kind: "ship", id })),
    warehouse: controls(kind === "resource" ? id : undefined, (id) => ({ kind: "resource", id })),
  }
}

import type { ResourceView } from "@api-types"
import type { ReactElement } from "react"
import { ResourceType } from "shared/domain/world/resources/ResourceType.ts"

type ResourcePresentation = {
  name: string
  Icon: () => ReactElement
}

export const RESOURCE_PRESENTATION: Record<ResourceType, ResourcePresentation> = {
  [ResourceType.METAL]: { name: "Metal", Icon: MetalIcon },
}

export function resourceQuantity(resources: readonly ResourceView[]): string {
  if (resources.length === 0) {
    return "0 selected"
  }
  const groups = Map.groupBy(resources, (resource) => resource.type)
  return Array.from(groups, ([type, items]) => `${items.length} ${RESOURCE_PRESENTATION[type].name.toLowerCase()}`).join(", ")
}

function MetalIcon(): ReactElement {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="w-3/5">
      <path fill="#717780" d="M2 22 6 12 15 5 24 8 30 20 22 27 9 28Z" />
      <path fill="#b9bfc6" d="m6 12 9-7 9 3-7 6Z" />
      <path fill="#949ca6" d="m2 22 4-10 11 2-7 6Z" />
      <path fill="#555c65" d="m17 14 7-6 6 12-10-2Z" />
      <path fill="#424850" d="m10 20 10-2 10 2-8 7-13 1Z" />
      <path fill="#858e99" d="m9 28 1-8 10-2 2 9Z" />
      <path fill="#c4cbd3" d="m10 20 7-6 3 4Z" />
    </svg>
  )
}

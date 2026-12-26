import type { ReactElement } from "react"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { ScrollArea } from "@/components/scroll-area.tsx"
import { usePlayGameContext } from "../PlayContext.tsx"

export function Warehouse({ planetId }: { planetId: PlanetId }): ReactElement {
  const { worldView } = usePlayGameContext()
  const inventory = worldView.inventory.filter((resource) => resource.planetId === planetId)
  return (
    <section aria-label="Warehouse" className="flex min-h-0 min-w-0 flex-col gap-2 p-5">
      <h2 className="font-heading text-lg font-semibold">Warehouse</h2>
      <ScrollArea className="min-h-0 flex-1">
        <ul className="flex flex-wrap gap-2 pr-3">
          {inventory.map((resource) => (
            <li key={resource.id} className="grid size-12 place-items-center rounded-md border bg-card">
              <svg viewBox="0 0 32 32" role="img" aria-label="Metal" className="size-8">
                <path fill="#717780" d="M2 22 6 12 15 5 24 8 30 20 22 27 9 28Z" />
                <path fill="#b9bfc6" d="m6 12 9-7 9 3-7 6Z" />
                <path fill="#949ca6" d="m2 22 4-10 11 2-7 6Z" />
                <path fill="#555c65" d="m17 14 7-6 6 12-10-2Z" />
                <path fill="#424850" d="m10 20 10-2 10 2-8 7-13 1Z" />
                <path fill="#858e99" d="m9 28 1-8 10-2 2 9Z" />
                <path fill="#c4cbd3" d="m10 20 7-6 3 4Z" />
              </svg>
            </li>
          ))}
        </ul>
      </ScrollArea>
    </section>
  )
}

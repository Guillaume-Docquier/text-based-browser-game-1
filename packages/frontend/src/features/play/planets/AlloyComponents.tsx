import type { GameDetails } from "@api-types"
import type { ReactElement } from "react"
import type { Metal } from "shared/domain/world/Item.ts"
import { HaulHistory } from "./HaulHistory.tsx"
export function AlloyComponents({ components, players }: { components: readonly Metal[]; players: GameDetails["players"] }): ReactElement {
  return (
    <section aria-label="Source metals" className="mt-3">
      <h4 className="font-semibold">Source metals · {components.length}</h4>
      <ul className="divide-y divide-border">
        {components.map((m) => (
          <li key={m.id} className="py-1">
            <p className="break-all">Metal {m.id}</p>
            <p>
              Producer {players.find((p) => p.id === m.producerPlayerId)?.alias ?? m.producerPlayerId} · Turn {m.producedTurn} · Hex{" "}
              {m.originSite + 1}
            </p>
            <p className="break-all">Source planet {m.originPlanetId}</p>
            <HaulHistory legs={m.haulHistory} players={players} />
          </li>
        ))}
      </ul>
    </section>
  )
}

import type { GameDetails, PlayerView } from "@api-types"
import { useMemo, type ReactElement } from "react"
import { itemName, makerOf, type Item } from "shared/domain/world/Item.ts"
import { productionPoints } from "shared/domain/world/productionPoints.ts"
import { refiningPoints } from "shared/domain/world/refiningPoints.ts"
import { transportPoints } from "shared/domain/world/transportPoints.ts"
import { formatPointShares } from "../formatPointShares.ts"
import { AlloyComponents } from "./AlloyComponents.tsx"
import { HaulHistory } from "./HaulHistory.tsx"

export function Stockpiles({
  dropOff,
  pickup,
  players,
  systems,
  finalTurn = null,
}: {
  finalTurn?: number | null | undefined
  systems: PlayerView["galaxy"]["systems"]
  dropOff: readonly Item[]
  pickup?: readonly Item[]
  players: GameDetails["players"]
}): ReactElement {
  const origins = useMemo(
    () => new Map(systems.flatMap((s) => s.planets.map((p) => [p.id, p.name + " · " + p.coordinates] as const))),
    [systems],
  )
  const title = pickup === undefined ? "Sun stockpile" : "Colony stockpiles"
  return (
    <section aria-label={title} className="min-w-0 space-y-3 rounded-xl border border-border/70 bg-card px-5 py-4">
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      <ItemPile
        finalTurn={finalTurn}
        title={pickup === undefined ? "Public drop-off" : "Private drop-off"}
        items={dropOff}
        players={players}
        origins={origins}
      />
      {pickup !== undefined && <ItemPile title="Public pickup" items={pickup} players={players} origins={origins} />}
    </section>
  )
}
function ItemPile({
  title,
  items,
  players,
  origins,
  finalTurn = null,
}: {
  finalTurn?: number | null | undefined
  origins: ReadonlyMap<Item["originPlanetId"], string>
  title: string
  items: readonly Item[]
  players: GameDetails["players"]
}): ReactElement {
  return (
    <section aria-label={title}>
      <h3 className="text-sm font-semibold">
        {title} · {items.length}
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Empty</p>
      ) : (
        <ul className="mt-1 max-h-60 divide-y divide-border/65 overflow-y-auto">
          {items.map((item) => {
            const lateDelivery = item.delivery !== undefined && finalTurn !== null && item.delivery.turn > finalTurn
            const awarded = item.delivery !== undefined && !lateDelivery
            return (
              <li key={item.id}>
                <details className="py-1.5 text-sm">
                  <summary className="cursor-pointer break-all font-medium">
                    {itemName(item.type)} {item.id}
                  </summary>
                  <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                    <dt>Mass</dt>
                    <dd>{item.mass}</dd>
                    <dt>{item.type === "METAL" ? "Producer" : "Refinery owner"}</dt>
                    <dd>{players.find((player) => player.id === makerOf(item))?.alias ?? makerOf(item)}</dd>
                    {item.delivery !== undefined && (
                      <>
                        <dt>Delivered</dt>
                        <dd className="break-words">
                          Turn {item.delivery.turn} ·{" "}
                          {players.find((p) => p.id === item.delivery?.playerId)?.alias ?? item.delivery.playerId}
                        </dd>
                      </>
                    )}
                    {lateDelivery && (
                      <>
                        <dt>Match result</dt>
                        <dd>After the match ended · excluded from final scores.</dd>
                      </>
                    )}
                    {awarded && (
                      <>
                        <dt>Production points</dt>
                        <dd>
                          <ul>
                            {Array.from(productionPoints([item]), ([producerId, points]) => (
                              <li key={producerId}>
                                {players.find((p) => p.id === producerId)?.alias ?? producerId} · {points}
                              </li>
                            ))}
                          </ul>
                        </dd>
                        {item.type === "ALLOY" && (
                          <>
                            <dt>Refining points</dt>
                            <dd>
                              {players.find((p) => p.id === item.refinerPlayerId)?.alias ?? item.refinerPlayerId} ·{" "}
                              {refiningPoints([item]).get(item.refinerPlayerId)}
                            </dd>
                          </>
                        )}
                        <dt>Transport points</dt>
                        <dd className="min-w-0 break-words">
                          <ul>
                            {Array.from(formatPointShares(transportPoints([item])), ([id, amount]) => (
                              <li key={id}>
                                {players.find((p) => p.id === id)?.alias ?? id} · {amount}
                              </li>
                            ))}
                          </ul>
                        </dd>
                      </>
                    )}
                    <dt>Produced</dt>
                    <dd className="min-w-0 break-words">
                      Turn {item.producedTurn} · {origins.get(item.originPlanetId) ?? item.originPlanetId} · Hex {item.originSite + 1}
                    </dd>
                  </dl>
                  {awarded && item.type === "ALLOY" && (
                    <p className="mt-2 text-muted-foreground">Source-metal LY count once. Each LY hauling the alloy counts four times.</p>
                  )}
                  {awarded &&
                    item.haulHistory.length === 0 &&
                    (item.type === "METAL" || item.components.every((component) => component.haulHistory.length === 0)) && (
                      <p className="mt-2 text-muted-foreground">
                        With no recorded hauling, the delivering player earns all transport points.
                      </p>
                    )}
                  <HaulHistory legs={item.haulHistory} players={players} />
                  {item.type === "ALLOY" && <AlloyComponents components={item.components} players={players} />}
                </details>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

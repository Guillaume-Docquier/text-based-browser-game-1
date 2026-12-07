import type { GameDetails, Planet, StarSystem } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import { Link } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import type { ReactElement, ReactNode } from "react"
import { BUILDING_DEFINITIONS } from "shared/domain/world/buildings/buildingDefinitions.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import type { LocatedItem } from "shared/domain/world/warehouse.ts"
import { buttonVariants } from "@/components/button.tsx"
import { planetArtwork } from "@/features/play/galaxy/star-system/planetArtwork.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useSetMineOutput } from "@/lib/api/useSetMineOutput.ts"
import { useOrderAction } from "../actions/useOrderAction.ts"
import { observationLabel } from "../observationLabel.ts"
import { projectedEffects } from "../planPlayerView.ts"
import { StationedShips } from "../ships/StationedShips.tsx"
import { PlanetSurface } from "./PlanetSurface.tsx"
import { ReleasePanel } from "./ReleasePanel.tsx"
import { Warehouse } from "./Warehouse.tsx"

export function PlanetPage({ planetId }: { planetId: PlanetId }): ReactElement {
  const { gameDetails, playerView, planning } = usePlayGameContext()
  const target = findPlanet(playerView.galaxy.systems, planetId)
  if (target === undefined) {
    return (
      <section className="flex flex-1 flex-col items-start gap-4 p-6">
        <h1 className="font-heading text-2xl">Planet unavailable</h1>
        <Link to="/games/$gameId/play/galaxy" params={{ gameId: gameDetails.id }} className={buttonVariants({ variant: "outline" })}>
          <ArrowLeft /> Return to Galaxy
        </Link>
      </section>
    )
  }

  const { system, planet } = target
  const systemName = system.star.id === SUN_ID ? "Sol" : system.star.name

  const owned = planet.observation === "current" && planet.ownerPlayerId === playerView.player.id && playerView.turn !== null
  const surfaceProps = {
    planet,
    artwork: planetArtwork(planet, system.star.id),
    navigation: (
      <nav aria-label="Planet navigation" className="flex flex-wrap gap-2">
        <Link
          to="/games/$gameId/play/galaxy"
          params={{ gameId: gameDetails.id }}
          search={{ starId: system.star.id }}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft /> Return to {systemName}
        </Link>
        {playerView.ending === null && (
          <Link
            to="/games/$gameId/play/ships"
            params={{ gameId: gameDetails.id }}
            search={{ bodyKind: "planet", bodyId: planet.id }}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Move here
          </Link>
        )}
      </nav>
    ),
  }
  const effects = projectedEffects(planning.turnPlan, planning.draft)
  const consumptions = effects.flatMap(({ effect, status }) =>
    effect.type === "consumeShip" && effect.claim.planetId === planet.id ? [{ shipId: effect.shipId, status }] : [],
  )
  const launches = effects.flatMap(({ effect, status }) =>
    effect.type === "launchShip" && effect.planetId === planet.id ? [{ ...effect, status }] : [],
  )
  return (
    <article aria-labelledby="planet-name" className="@container flex min-w-0 flex-1 flex-col overflow-auto bg-background">
      <div className="grid grow gap-px bg-border @3xl:grid-cols-[minmax(0,2fr)_minmax(0,5fr)_minmax(0,2fr)]">
        <PlanetFacts planet={planet} ownerName={planetOwnerName(planet, gameDetails.players)} />
        {owned ? (
          <ColonySurface key={planet.id} {...surfaceProps} />
        ) : (
          <PlanetSurface key={planet.id} {...surfaceProps} projection={planning} buildings={playerView.buildings} />
        )}
      </div>
      <div className="grid min-h-32 basis-1/3 gap-px border-t bg-border @xl:grid-cols-2">
        <section aria-label="Hangar" className="min-w-0 space-y-3 bg-background p-5">
          <h2 className="font-heading text-lg font-semibold">Hangar</h2>
          {launches.length > 0 || playerView.ships.some((ship) => ship.planetId === planet.id) ? (
            <StationedShips
              key={planet.id}
              body={{ kind: "planet", ...planet }}
              launches={launches}
              consumptions={consumptions}
              ships={playerView.ships}
              players={gameDetails.players}
              moveFor={
                playerView.ending !== null
                  ? undefined
                  : {
                      gameId: gameDetails.id,
                      playerId: playerView.player.id,
                      claimOrders: planning.claimOrders,
                      loadOrders: planning.loadOrders,
                      unloadOrders: planning.unloadOrders,
                    }
              }
            />
          ) : (
            <p className="text-sm text-muted-foreground">No visible ships stationed here.</p>
          )}
        </section>
        <section aria-label="Warehouse" className="min-w-0 space-y-3 bg-background p-5">
          <h2 className="font-heading text-lg font-semibold">Warehouse</h2>
          <PlanetWarehouse planet={planet} />
        </section>
      </div>
    </article>
  )
}

function ColonyRelease({ planet, items }: { planet: Planet; items: readonly LocatedItem[] }): ReactElement {
  const { canTakeAction, planning } = usePlayGameContext()
  const release = useOrderAction()
  return (
    <ReleasePanel
      colony={`${planet.name} · ${planet.coordinates}`}
      items={items}
      eligibleItemIds={planning.inventoryChoices({ type: "release", planetId: planet.id }).itemIds}
      orders={planning.releaseOrders.filter((order) => order.planetId === planet.id)}
      open={canTakeAction}
      pending={release.isPending}
      error={release.error?.message}
      submit={(itemIds, onSuccess) => {
        release.submit({ type: "release", planetId: planet.id, itemIds }, onSuccess)
      }}
      cancel={(orderId) => {
        release.cancel(orderId)
      }}
    />
  )
}

function ColonySurface({ planet, artwork, navigation }: { planet: Planet; artwork: string; navigation: ReactNode }): ReactElement {
  const { playerView, canTakeAction, gameDetails, planning, privatePlanning } = usePlayGameContext()
  const refine = useOrderAction()
  const stored = playerView.warehouses.colonies.find((c) => c.planetId === planet.id)?.items ?? []
  const mine = useSetMineOutput()
  const buildingOrder = useOrderAction()
  Assert.isTrue(playerView.turn !== null)
  const target = { gameId: playerView.gameId, turn: playerView.turn }
  return (
    <PlanetSurface
      planet={planet}
      artwork={artwork}
      navigation={navigation}
      projection={planning}
      buildings={playerView.buildings}
      refining={{
        players: gameDetails.players,
        choicesFor: (buildingId) => {
          const choices = planning.inventoryChoices({ type: "refining", buildingId })
          return {
            inputCount: choices.limit,
            outputs: choices.outputs,
            metals: stored.filter((item) => item.type === "METAL").filter((item) => choices.itemIds.includes(item.id)),
          }
        },
        orders: planning.refineOrders,
        open: canTakeAction,
        pending: refine.isPending,
        error: refine.error?.message,
        submit: (refineryId, itemIds, output) => {
          refine.submit({ type: "refining", buildingId: refineryId, itemIds, output })
        },
        cancel: (orderId) => {
          refine.cancel(orderId)
        },
      }}
      mining={{
        outputs: privatePlanning?.settings.mineOutputs ?? [],
        open: canTakeAction,
        pending: mine.isPending,
        error: mine.error?.message,
        set: (mineId, output) => {
          mine.mutate({ ...target, mineId, output })
        },
      }}
      {...(planning.turnPlan !== undefined &&
        playerView.ending === null && {
          planning: {
            rules: planning.turnPlan,
            turn: playerView.turn,
            open: canTakeAction,
            pending: buildingOrder.isPending,
            error: buildingOrder.error?.message,
            submit: buildingOrder.submit,
            cancel: buildingOrder.cancel,
          },
        })}
    />
  )
}

function PlanetFacts({ planet, ownerName }: { planet: Planet; ownerName: string }): ReactElement {
  const { playerView, gameDetails, planning } = usePlayGameContext()
  const ownership = projectedEffects(planning.turnPlan, planning.draft).flatMap(({ effect, status }) =>
    effect.type === "settlePlanet" && effect.planetId === planet.id
      ? [{ owner: gameDetails.players.find((player) => player.id === effect.playerId)?.alias ?? effect.playerId, status }]
      : [],
  )[0]
  const passiveIncome = playerView.buildings
    .filter((building) => building.planetId === planet.id)
    .reduce(
      (sum, building) => sum + (planning.turnPlan?.buildingDefinition(building.type) ?? BUILDING_DEFINITIONS[building.type]).income,
      0,
    )
  const facts = [
    ["Coordinates", planet.coordinates],
    ["Observation", observationLabel(planet)],
    ["Owner", ownerName],
    ...(ownership === undefined ? [] : [[ownership.status + " owner if claim succeeds", ownership.owner]]),
    ["Biome", formatCategory(planet.biome)],
    ["Size", formatCategory(planet.size)],
    ["Area", planet.area === null ? "Unknown" : `${planet.area.toLocaleString()} slots`],
    ["Metal production per mine per turn", planet.metalProduction ?? "Unknown"],
    ["Remaining metal deposit", planet.remainingMetalDeposit ?? "Unknown"],
    ["Passive credit income", planet.observation === "unknown" ? "Unknown" : `${passiveIncome} credits per turn`],
  ] as const

  return (
    <section aria-label="Planet attributes" className="min-w-0 bg-background p-5 wrap-anywhere">
      <h1 id="planet-name" className="font-heading text-2xl font-semibold">
        {planet.name}
      </h1>
      <dl className="mt-5 divide-y border-t">
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-2 py-2.5">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="break-words text-right text-sm font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function formatCategory(category: string | null): string {
  if (category === null) {
    return "Unknown"
  }
  return category.charAt(0) + category.slice(1).toLowerCase()
}

function findPlanet(systems: readonly StarSystem[], planetId: PlanetId): { system: StarSystem; planet: Planet } | undefined {
  for (const system of systems) {
    const planet = system.planets.find(({ id }) => id === planetId)
    if (planet !== undefined) {
      return { system, planet }
    }
  }
  return undefined
}

function planetOwnerName(planet: Planet, players: GameDetails["players"]): string {
  const owner = players.find(({ id }) => id === planet.ownerPlayerId)
  const ownerName =
    planet.observation === "unknown"
      ? "Unknown"
      : planet.ownerPlayerId === null
        ? "Unclaimed"
        : (owner?.alias ?? `Player ${planet.ownerPlayerId}`)

  return ownerName
}
function PlanetWarehouse({ planet }: { planet: Planet }): ReactElement | null {
  const { playerView, gameDetails } = usePlayGameContext()
  const warehouse = playerView.warehouses.colonies.find((colony) => colony.planetId === planet.id)
  if (warehouse === undefined) {
    return <p className="text-sm text-muted-foreground">No warehouse inventory in view.</p>
  }
  const canRelease =
    playerView.ending === null &&
    playerView.turn !== null &&
    (planet.ownerPlayerId === playerView.player.id || warehouse.items.some((item) => item.ownerPlayerId === playerView.player.id))
  return (
    <>
      {canRelease && <ColonyRelease key={`${playerView.gameId}-${playerView.turn}-${planet.id}`} planet={planet} items={warehouse.items} />}
      <Warehouse systems={playerView.galaxy.systems} items={warehouse.items} players={gameDetails.players} />
    </>
  )
}

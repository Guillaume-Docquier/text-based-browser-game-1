import type { GameDetails, Planet, StarSystem } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import { Link } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import type { ReactElement } from "react"
import type { Item } from "shared/domain/world/Item.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { buttonVariants } from "@/components/button.tsx"
import { planetArtwork } from "@/features/play/galaxy/star-system/planetArtwork.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useConstruction } from "@/lib/api/useConstruction.ts"
import { useRefineItems } from "@/lib/api/useRefineItems.ts"
import { useReleaseItems } from "@/lib/api/useReleaseItems.ts"
import { useSetMineOutput } from "@/lib/api/useSetMineOutput.ts"
import { useShipbuild } from "@/lib/api/useShipbuild.ts"
import { observationLabel } from "../observationLabel.ts"
import { StationedShips } from "../ships/StationedShips.tsx"
import { PlanetSurface } from "./PlanetSurface.tsx"
import { ReleasePanel } from "./ReleasePanel.tsx"
import { Stockpiles } from "./Stockpiles.tsx"

export function PlanetPage({ planetId }: { planetId: PlanetId }): ReactElement {
  const { gameDetails, playerView } = usePlayGameContext()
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

  const canBuild = playerView.ending === null && planet.observation === "current" && planet.ownerPlayerId === playerView.player.id
  const artwork = planetArtwork(planet, system.star.id)
  return (
    <article aria-labelledby="planet-name" className="flex min-w-0 flex-1 flex-col gap-5 overflow-y-auto p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="planet-name" className="font-heading text-3xl font-semibold">
          {planet.name}
        </h1>
        <div className="flex flex-wrap gap-2">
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
          <Link
            to="/games/$gameId/play/galaxy"
            params={{ gameId: gameDetails.id }}
            search={{ starId: system.star.id }}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft /> Return to {systemName}
          </Link>
        </div>
      </header>
      <div className="grid flex-1 content-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
        <ObservedSurface planet={planet} artwork={artwork} canBuild={canBuild} />

        <div className="flex flex-col gap-4">
          <StationedShips
            key={planet.id}
            body={{ kind: "planet", ...planet }}
            ships={playerView.ships}
            players={gameDetails.players}
            moveFor={
              playerView.ending !== null
                ? undefined
                : {
                    gameId: gameDetails.id,
                    playerId: playerView.player.id,
                    claimOrders: playerView.claimOrders,
                    loadOrders: playerView.loadOrders,
                    unloadOrders: playerView.unloadOrders,
                  }
            }
          />
          <PlanetFacts planet={planet} ownerName={planetOwnerName(planet, gameDetails.players)} />
          <PlanetStockpiles planet={planet} canBuild={canBuild} />
        </div>
      </div>
    </article>
  )
}

function ColonyRelease({ planet, dropOff }: { planet: Planet; dropOff: readonly Item[] }): ReactElement {
  const { playerView, canTakeAction } = usePlayGameContext()
  const release = useReleaseItems(playerView.gameId)
  Assert.isTrue(playerView.turn !== null)
  const target = { gameId: playerView.gameId, turn: playerView.turn }
  return (
    <ReleasePanel
      colony={`${planet.name} · ${planet.coordinates}`}
      dropOff={dropOff.filter(
        (item) =>
          !playerView.refineOrders.some((o) => o.itemIds.includes(item.id)) &&
          !playerView.loadOrders.some((order) => order.items.some((i) => i.id === item.id)),
      )}
      orders={playerView.releaseOrders.filter((order) => order.planetId === planet.id)}
      open={canTakeAction}
      pending={release.isPending}
      error={release.error?.message}
      submit={(itemIds, onSuccess) => {
        release.mutate({ ...target, action: "submit", planetId: planet.id, itemIds }, { onSuccess })
      }}
      cancel={(orderId) => {
        release.mutate({ ...target, action: "cancel", orderId })
      }}
    />
  )
}

function ColonySurface({ planet, artwork }: { planet: Exclude<Planet, { observation: "unknown" }>; artwork: string }): ReactElement {
  const { playerView, canTakeAction, gameDetails } = usePlayGameContext()
  const refine = useRefineItems(playerView.gameId)
  const stored = playerView.stockpiles.colonies.find((c) => c.planetId === planet.id)?.dropOff ?? []
  const reserved = new Set([
    ...playerView.refineOrders.flatMap((o) => o.itemIds),
    ...playerView.releaseOrders.flatMap((o) => o.itemIds),
    ...playerView.loadOrders.flatMap((o) => o.items.map((i) => i.id)),
  ])
  const shipbuild = useShipbuild(playerView.gameId)
  const mine = useSetMineOutput(playerView.gameId)
  const construction = useConstruction(playerView.gameId)
  Assert.isTrue(playerView.turn !== null)
  const target = { gameId: playerView.gameId, turn: playerView.turn }
  return (
    <PlanetSurface
      planet={planet}
      artwork={artwork}
      buildings={playerView.buildings}
      refining={{
        players: gameDetails.players,
        metals: stored.filter((i) => i.type === "METAL").filter((i) => !reserved.has(i.id)),
        orders: playerView.refineOrders,
        open: canTakeAction,
        pending: refine.isPending,
        error: refine.error?.message,
        submit: (refineryId, itemIds, pile) => {
          refine.mutate({ ...target, action: "submit", planetId: planet.id, refineryId, itemIds, pile })
        },
        cancel: (orderId) => {
          refine.mutate({ ...target, action: "cancel", orderId })
        },
      }}
      mining={{
        outputs: playerView.mineOutputs,
        open: canTakeAction,
        pending: mine.isPending,
        error: mine.error?.message,
        set: (mineId, pile) => {
          mine.mutate({ ...target, mineId, pile })
        },
      }}
      shipbuilding={{
        orders: playerView.shipbuildOrders,
        open: canTakeAction,
        pending: shipbuild.isPending,
        available: playerView.availableCredits,
        error: shipbuild.error?.message,
        submit: (yardId, type) => {
          shipbuild.mutate({ ...target, action: "submit", yardId, type })
        },
        cancel: (orderId) => {
          shipbuild.mutate({ ...target, action: "cancel", orderId })
        },
      }}
      planning={{
        playerId: playerView.player.id,
        turn: playerView.turn,
        available: playerView.availableCredits,
        orders: playerView.constructionOrders,
        open: canTakeAction,
        pending: construction.isPending,
        error: construction.error?.message,
        submit: (site, type) => {
          construction.mutate({ ...target, action: "submit", planetId: planet.id, type, site })
        },
        cancel: (orderId) => {
          construction.mutate({ ...target, action: "cancel", orderId })
        },
      }}
    />
  )
}

function PlanetFacts({ planet, ownerName }: { planet: Planet; ownerName: string }): ReactElement {
  const facts = [
    ["Coordinates", planet.coordinates],
    ["Observation", observationLabel(planet)],
    ["Owner", ownerName],
    ["Biome", formatCategory(planet.biome)],
    ["Size", formatCategory(planet.size)],
    ["Area", planet.area === null ? "Unknown" : `${planet.area.toLocaleString()} slots`],
    ["Metal production per mine per turn", planet.metalProduction ?? "Unknown"],
    ["Remaining metal deposit", planet.remainingMetalDeposit ?? "Unknown"],
  ] as const

  return (
    <section aria-labelledby="planet-attributes" className="w-full rounded-xl border border-border/70 bg-card px-5 py-4">
      <h2 id="planet-attributes" className="font-heading text-lg font-semibold">
        Planet attributes
      </h2>
      <dl className="mt-2 divide-y divide-border/60">
        {facts.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-2.5">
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
function ObservedSurface({ planet, artwork, canBuild }: { planet: Planet; artwork: string; canBuild: boolean }): ReactElement {
  const { playerView } = usePlayGameContext()
  return planet.observation === "unknown" ? (
    <section aria-label="Planet surface" className="rounded-xl border border-border/70 bg-card p-5">
      <div className="flex items-center gap-3">
        <img src={artwork} alt={planet.name} className="size-10" />
        <h2 className="font-heading text-lg font-semibold">Planet surface</h2>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">Surface and buildings unknown</p>
    </section>
  ) : canBuild ? (
    <ColonySurface key={planet.id} planet={planet} artwork={artwork} />
  ) : (
    <PlanetSurface key={planet.id} planet={planet} artwork={artwork} buildings={playerView.buildings} />
  )
}

function PlanetStockpiles({ planet, canBuild }: { planet: Planet; canBuild: boolean }): ReactElement | null {
  const { playerView, gameDetails } = usePlayGameContext()
  const piles = playerView.stockpiles.colonies.find((colony) => colony.planetId === planet.id)
  if (piles === undefined) {
    return null
  }
  return (
    <>
      {canBuild && <ColonyRelease key={`${playerView.gameId}-${playerView.turn}-${planet.id}`} planet={planet} dropOff={piles.dropOff} />}
      <Stockpiles systems={playerView.galaxy.systems} dropOff={piles.dropOff} pickup={piles.pickup} players={gameDetails.players} />
    </>
  )
}

import type { Planet, StarSystem } from "@api-types"
import { Link, useNavigate } from "@tanstack/react-router"
import { ArrowLeft, LocateFixed } from "lucide-react"
import { type AnimationEvent, type ReactElement, useState } from "react"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import { Button } from "@/components/button.tsx"
import { GalaxyMap } from "@/features/play/galaxy/GalaxyMap.tsx"
import { StarSystemMap } from "@/features/play/galaxy/star-system/StarSystemMap.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useInventoryProjection } from "../inventoryProjection.ts"
import { Warehouse } from "../planets/Warehouse.tsx"
import { StationedShips } from "../ships/StationedShips.tsx"
import { DysonSwarm } from "./DysonSwarm.tsx"
import { useMapOrders, type MapOrders } from "./mapOrders.ts"
import { PlayerScores } from "./PlayerScores.tsx"

export function GalaxyPage({ starId, showLegacySwarm = false }: { starId: StarId | undefined; showLegacySwarm?: boolean }): ReactElement {
  const { gameDetails, playerView } = usePlayGameContext()
  const navigate = useNavigate()
  const orders = useMapOrders()
  const hasSun = playerView.galaxy.systems.some((system) => system.star.id === SUN_ID)
  const [galaxyResetSignal, setGalaxyResetSignal] = useState(0)
  const [starSystemResetSignal, setStarSystemResetSignal] = useState(0)
  const selectedSystem = playerView.galaxy.systems.find(({ star }) => star.id === starId)

  function resetView(): void {
    if (selectedSystem === undefined) {
      setGalaxyResetSignal((currentSignal) => currentSignal + 1)
      return
    }

    setStarSystemResetSignal((currentSignal) => currentSignal + 1)
  }

  function selectSystem(id: StarId | undefined): void {
    void navigate({ to: "/games/$gameId/play/galaxy", params: { gameId: gameDetails.id }, search: id === undefined ? {} : { starId: id } })
  }

  function selectPlanet(planet: Planet): void {
    void navigate({ to: "/games/$gameId/play/planet/$planetId", params: { gameId: gameDetails.id, planetId: planet.id } })
  }

  const exit = useSystemExit(starId, () => {
    selectSystem(undefined)
  })

  return (
    <section className="flex min-h-[34rem] min-w-0 flex-1 flex-col">
      <div role="presentation" className="relative min-h-[34rem] flex-1 overflow-hidden bg-[#05080f]">
        <div className="absolute inset-0">
          <div className="size-full" inert={selectedSystem !== undefined}>
            <GalaxyMap
              orders={orders}
              galaxy={playerView.galaxy}
              currentPlayerId={playerView.player.id}
              resetSignal={galaxyResetSignal}
              onSelectSystem={(system) => {
                selectSystem(system.star.id)
              }}
            />
          </div>
          {selectedSystem !== undefined && (
            <SystemLayer
              orders={orders}
              system={selectedSystem}
              exiting={exit.inProgress}
              resetSignal={starSystemResetSignal}
              finishExit={exit.onAnimationEnd}
              showGalaxy={exit.start}
              selectPlanet={selectPlanet}
            />
          )}
        </div>

        <MapSummary selectedSystem={selectedSystem} />
        <MapControls
          selectedSystem={selectedSystem}
          showLegacySwarm={showLegacySwarm}
          hasSun={hasSun}
          selectSystem={selectSystem}
          showGalaxy={exit.start}
          resetView={resetView}
        />
        <SystemInventory selectedSystem={selectedSystem} showLegacySwarm={showLegacySwarm && !hasSun} />
        <div className="pointer-events-none absolute bottom-4 left-4 rounded-md border border-border/70 bg-background/85 px-2.5 py-1.5 text-xs text-muted-foreground backdrop-blur-sm">
          {selectedSystem === undefined
            ? "Drag to pan · Scroll or pinch to zoom · Select a region to center or a star to inspect"
            : "Drag to pan · Scroll or pinch to zoom"}
        </div>
      </div>
    </section>
  )
}

type SystemExit = {
  inProgress: boolean
  start: () => void
  onAnimationEnd: (event: AnimationEvent<HTMLDivElement>) => void
}
function useSystemExit(starId: StarId | undefined, onExit: () => void): SystemExit {
  const [exitingStarId, setExitingStarId] = useState<StarId>()
  const inProgress = starId !== undefined && exitingStarId === starId
  function start(): void {
    setExitingStarId(starId)
  }

  function onAnimationEnd(event: AnimationEvent<HTMLDivElement>): void {
    if (event.currentTarget === event.target && event.animationName === "exit" && inProgress) {
      setExitingStarId(undefined)
      onExit()
    }
  }

  return { inProgress, start, onAnimationEnd }
}

function MapSummary({ selectedSystem }: { selectedSystem: StarSystem | undefined }): ReactElement {
  const { playerView } = usePlayGameContext()
  const totalNbPlanets = playerView.galaxy.systems.flatMap((system) => system.planets).length

  return (
    <div className="pointer-events-none absolute top-4 left-4 rounded-md border border-border/70 bg-background/85 px-3 py-2 shadow-lg backdrop-blur-sm">
      <h1 className="font-heading text-base font-semibold text-foreground">
        {selectedSystem === undefined ? "Galaxy" : selectedSystem.star.id === SUN_ID ? "Sol" : selectedSystem.star.name}
      </h1>
      <p className="text-xs text-muted-foreground">
        {selectedSystem === undefined ? "" : `Coordinates: ${selectedSystem.star.coordinates}`}
      </p>
      <p className="text-xs text-muted-foreground">
        {selectedSystem === undefined
          ? `${playerView.galaxy.systems.length.toLocaleString()} Stars | ${totalNbPlanets.toLocaleString()} Planets`
          : `1 Star | ${selectedSystem.planets.length} ${selectedSystem.planets.length === 1 ? "planet" : "planets"}`}
      </p>
    </div>
  )
}
function MapControls({
  selectedSystem,
  showLegacySwarm,
  hasSun,
  selectSystem,
  showGalaxy,
  resetView,
}: {
  selectedSystem: StarSystem | undefined
  showLegacySwarm: boolean
  hasSun: boolean
  selectSystem: (id: StarId) => void
  showGalaxy: () => void
  resetView: () => void
}): ReactElement {
  const { gameDetails, playerView } = usePlayGameContext()
  const navigate = useNavigate()
  return (
    <div className="absolute top-4 right-4 flex flex-wrap justify-end gap-2">
      {selectedSystem === undefined && (
        <Button
          size="sm"
          variant="outline"
          className="bg-background/85"
          onClick={() => {
            if (hasSun) {
              selectSystem(SUN_ID)
            } else {
              void navigate({
                to: "/games/$gameId/play/galaxy",
                params: { gameId: gameDetails.id },
                search: showLegacySwarm ? {} : { swarm: true },
              })
            }
          }}
        >
          Dyson swarm
        </Button>
      )}
      {selectedSystem !== undefined && playerView.ending === null && (
        <Link
          to="/games/$gameId/play/ships"
          params={{ gameId: gameDetails.id }}
          search={{ bodyKind: "star", bodyId: selectedSystem.star.id }}
          className="rounded-md border border-border bg-background/85 px-3 py-1.5 text-sm font-medium"
        >
          Move here
        </Link>
      )}
      {selectedSystem !== undefined && (
        <Button className="bg-background/85 backdrop-blur-sm" size="sm" variant="outline" onClick={showGalaxy}>
          <ArrowLeft />
          Galaxy
        </Button>
      )}
      <Button className="bg-background/85 backdrop-blur-sm" size="sm" variant="outline" onClick={resetView}>
        <LocateFixed />
        Reset view
      </Button>
    </div>
  )
}
function SystemInventory({
  selectedSystem,
  showLegacySwarm,
}: {
  selectedSystem: StarSystem | undefined
  showLegacySwarm: boolean
}): ReactElement {
  const { gameDetails, playerView, planning } = usePlayGameContext()
  const inventory = useInventoryProjection()
  return (
    <>
      {selectedSystem === undefined && showLegacySwarm && (
        <div className="absolute bottom-12 right-4 max-h-[70%] max-w-[min(20rem,90%)] space-y-2 overflow-y-auto">
          <DysonSwarm ended={playerView.ending !== null} swarm={playerView.swarm} hasSun={false} />
          <PlayerScores players={gameDetails.players} scores={playerView.scores} />
        </div>
      )}
      {selectedSystem !== undefined && (
        <div className="absolute bottom-12 right-4 max-h-[48%] max-w-[min(20rem,90%)] space-y-2 overflow-y-auto">
          {selectedSystem.star.id === SUN_ID && (
            <>
              <DysonSwarm ended={playerView.ending !== null} swarm={playerView.swarm} />
              <PlayerScores players={gameDetails.players} scores={playerView.scores} />
              <Warehouse
                finalTurn={playerView.ending?.turn}
                systems={playerView.galaxy.systems}
                sun
                rows={inventory({ kind: "sun" })}
                players={gameDetails.players}
              />
            </>
          )}
          <StationedShips
            key={selectedSystem.star.id}
            body={{ kind: "star", ...selectedSystem.star }}
            ships={playerView.ships}
            inventory={inventory}
            players={gameDetails.players}
            moveFor={
              playerView.ending !== null
                ? undefined
                : { gameId: gameDetails.id, playerId: playerView.player.id, unloadOrders: planning.unloadOrders }
            }
          />
        </div>
      )}
    </>
  )
}

function SystemLayer({
  orders,
  system,
  exiting,
  resetSignal,
  finishExit,
  showGalaxy,
  selectPlanet,
}: {
  orders: MapOrders
  system: StarSystem
  exiting: boolean
  resetSignal: number
  finishExit: (event: AnimationEvent<HTMLDivElement>) => void
  showGalaxy: () => void
  selectPlanet: (planet: Planet) => void
}): ReactElement {
  const { gameDetails } = usePlayGameContext()
  return (
    <div
      className={`absolute inset-0 bg-[#05080f] ${exiting ? "animate-out fade-out-0 duration-300 fill-mode-forwards" : ""}`}
      onAnimationEnd={finishExit}
    >
      <div
        className={`size-full duration-300 ${exiting ? "animate-out zoom-out-95 fill-mode-forwards" : "animate-in fade-in-0 zoom-in-95"}`}
      >
        <StarSystemMap
          orders={orders}
          system={system}
          players={gameDetails.players}
          resetSignal={resetSignal}
          onSelectGalaxy={showGalaxy}
          onSelectPlanet={selectPlanet}
        />
      </div>
    </div>
  )
}

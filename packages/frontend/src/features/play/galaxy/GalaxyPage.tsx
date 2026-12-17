import type { Planet, StarSystem } from "@api-types"
import { ArrowLeft, LocateFixed } from "lucide-react"
import { type AnimationEvent, type ReactElement, useState } from "react"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import { Button } from "@/components/button.tsx"
import { GalaxyMap } from "@/features/play/galaxy/GalaxyMap.tsx"
import { getPlanetOwnerName } from "@/features/play/galaxy/star-system/getPlanetOwnerName.ts"
import { StarSystemMap } from "@/features/play/galaxy/star-system/StarSystemMap.tsx"
import { PlanetView } from "@/features/play/planets/PlanetView.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useCancelOrderAction } from "../actions/useCancelOrderAction.ts"
import { useSubmitOrderAction } from "../actions/useSubmitOrderAction.ts"
import type { OrderActions } from "../ships/MoveShip.tsx"
import { type Stations, useStations } from "../ships/stationedShips.ts"
import { galaxyPosition, insideSystem, systemPosition, type MapFocus } from "./shipGeometry.ts"

type GalaxyView = { focus?: MapFocus } & ({ type: "galaxy" } | { type: "star-system"; starId: StarId; transition: "entering" | "exiting" })

function initialView(
  systems: readonly StarSystem[],
  stations: Stations,
  bodyId: string | undefined,
  shipId: ShipId | undefined,
): GalaxyView {
  const destination = bodyId === undefined ? undefined : stations.bodies.get(bodyId)
  if (destination !== undefined) {
    return {
      type: "star-system",
      transition: "entering",
      starId: destination.star.id,
      focus: { point: systemPosition(destination.star, destination.body) },
    }
  }
  const ship = stations.flights.find(({ entry }) => entry.ship.id === shipId)?.entry.ship
  if (ship === undefined) {
    return { type: "galaxy" }
  }
  const system = systems.find(({ star }) => insideSystem(star, ship))
  if (system !== undefined) {
    return {
      type: "star-system",
      transition: "entering",
      starId: system.star.id,
      focus: { point: systemPosition(system.star, ship), shipId: ship.id },
    }
  }
  return { type: "galaxy", focus: { point: galaxyPosition(ship), shipId: ship.id } }
}

type PlanetTarget = { readonly system: StarSystem; readonly planet: Planet }

export function GalaxyPage(props: GalaxyPageProps): ReactElement {
  const submit = useSubmitOrderAction()
  const cancel = useCancelOrderAction()
  return <GalaxyViews {...props} actions={{ submit, cancel }} />
}
type GalaxyPageProps = {
  bodyId?: string | undefined
  shipId?: ShipId | undefined
  planetId: PlanetId | undefined
  onChangePlanet: (id: PlanetId | undefined) => void
}
export function GalaxyViews({
  actions,
  bodyId,
  shipId,
  planetId,
  onChangePlanet,
}: GalaxyPageProps & { actions?: OrderActions }): ReactElement {
  const { gameDetails, playerView } = usePlayGameContext()
  const stations = useStations()
  const target = findPlanetTarget(playerView.galaxy.systems, planetId)
  const [view, setView] = useState<GalaxyView>(() => initialView(playerView.galaxy.systems, stations, bodyId, shipId))
  const [galaxyResetSignal, setGalaxyResetSignal] = useState(0)
  const [starSystemResetSignal, setStarSystemResetSignal] = useState(0)
  const selectedSystem = view.type === "star-system" ? playerView.galaxy.systems.find(({ star }) => star.id === view.starId) : undefined
  const isExitingStarSystem = view.type === "star-system" && view.transition === "exiting"

  function resetView(): void {
    if (selectedSystem === undefined) {
      setGalaxyResetSignal((currentSignal) => currentSignal + 1)
      return
    }

    setStarSystemResetSignal((currentSignal) => currentSignal + 1)
  }

  function showGalaxy(): void {
    setView((currentView) => {
      if (currentView.type === "galaxy" || currentView.transition === "exiting") {
        return currentView
      }

      return { ...currentView, transition: "exiting" }
    })
  }

  function finishShowingGalaxy(event: AnimationEvent<HTMLDivElement>): void {
    if (event.currentTarget !== event.target || event.animationName !== "exit" || view.type !== "star-system") {
      return
    }

    setView({ type: "galaxy" })
  }

  function showStarSystem(system: StarSystem): void {
    setView({ type: "star-system", starId: system.star.id, transition: "entering" })
  }

  if (target !== undefined) {
    return (
      <PlanetView
        actions={actions}
        key={`${target.planet.id}/${playerView.turn}`}
        planet={target.planet}
        buildings={playerView.buildings.filter((building) => building.planetId === target.planet.id)}
        ownerName={getPlanetOwnerName(target.planet, gameDetails.players)}
        onBack={() => {
          showStarSystem(target.system)
          onChangePlanet(undefined)
        }}
      />
    )
  }

  return (
    <section className="flex min-h-[34rem] min-w-0 flex-1 flex-col">
      <div role="presentation" className="relative min-h-[34rem] flex-1 overflow-hidden bg-[#05080f]">
        <div className="absolute inset-0">
          <div className="size-full" inert={selectedSystem !== undefined}>
            <GalaxyMap
              galaxy={playerView.galaxy}
              stations={stations}
              actions={actions}
              currentPlayerId={playerView.player.id}
              focus={view.type === "galaxy" ? view.focus : undefined}
              resetSignal={galaxyResetSignal}
              onSelectSystem={showStarSystem}
            />
          </div>
          {selectedSystem !== undefined && (
            <div
              className={`absolute inset-0 bg-[#05080f] ${
                isExitingStarSystem ? "animate-out fade-out-0 duration-300 fill-mode-forwards" : ""
              }`}
              onAnimationEnd={finishShowingGalaxy}
            >
              <div
                className={`size-full duration-300 ${
                  isExitingStarSystem ? "animate-out zoom-out-95 fill-mode-forwards" : "animate-in fade-in-0 zoom-in-95"
                }`}
              >
                <StarSystemMap
                  system={selectedSystem}
                  stations={stations}
                  actions={actions}
                  players={gameDetails.players}
                  focus={view.focus}
                  resetSignal={starSystemResetSignal}
                  onSelectGalaxy={showGalaxy}
                  onSelectPlanet={(planet) => {
                    onChangePlanet(planet.id)
                  }}
                />
              </div>
            </div>
          )}
        </div>

        <MapOverlay systems={playerView.galaxy.systems} selectedSystem={selectedSystem} showGalaxy={showGalaxy} resetView={resetView} />
      </div>
    </section>
  )
}

function MapOverlay({
  systems,
  selectedSystem,
  showGalaxy,
  resetView,
}: {
  systems: readonly StarSystem[]
  selectedSystem: StarSystem | undefined
  showGalaxy: () => void
  resetView: () => void
}): ReactElement {
  const totalNbPlanets = systems.reduce((count, system) => count + system.planets.length, 0)
  return (
    <>
      <div className="pointer-events-none absolute top-4 left-4 rounded-md border border-border/70 bg-background/85 px-3 py-2 shadow-lg backdrop-blur-sm">
        <h1 className="font-heading text-base font-semibold text-foreground">
          {selectedSystem === undefined ? "Galaxy" : selectedSystem.star.name}
        </h1>
        <p className="text-xs text-muted-foreground">
          {selectedSystem === undefined ? "" : `Coordinates: ${selectedSystem.star.coordinates}`}
        </p>
        <p className="text-xs text-muted-foreground">
          {selectedSystem === undefined
            ? `${systems.length.toLocaleString()} Stars | ${totalNbPlanets.toLocaleString()} Planets`
            : `1 Star | ${selectedSystem.planets.length} ${selectedSystem.planets.length === 1 ? "planet" : "planets"}`}
        </p>
      </div>

      <div className="absolute top-4 right-4 flex gap-2">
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
    </>
  )
}

function findPlanetTarget(systems: readonly StarSystem[], planetId: PlanetId | undefined): PlanetTarget | undefined {
  if (planetId === undefined) {
    return undefined
  }

  for (const system of systems) {
    const planet = system.planets.find(({ id }) => id === planetId)
    if (planet !== undefined) {
      return { system, planet }
    }
  }

  return undefined
}

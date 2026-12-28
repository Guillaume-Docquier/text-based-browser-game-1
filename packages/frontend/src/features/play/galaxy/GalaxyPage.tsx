import type { PlanetView, ShipView, StarSystemView } from "@api-types"
import { ArrowLeft, LocateFixed } from "lucide-react"
import { type AnimationEvent, type ReactElement, useState } from "react"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import { Button } from "@/components/button.tsx"
import { GalaxyMap } from "@/features/play/galaxy/GalaxyMap.tsx"
import { getPlanetOwnerName } from "@/features/play/galaxy/star-system/getPlanetOwnerName.ts"
import { StarSystemMap } from "@/features/play/galaxy/star-system/StarSystemMap.tsx"
import { PlanetDetails } from "@/features/play/planets/PlanetDetails.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useCancelOrderAction } from "../actions/useCancelOrderAction.ts"
import { useSubmitOrderAction } from "../actions/useSubmitOrderAction.ts"
import { formatCount, PlayHeading } from "../components/PlayHeading.tsx"
import type { OrderActions } from "../ships/ShipOrders.tsx"
import { type Stations, useStations } from "../ships/stationedShips.ts"
import { scanSources } from "./scanSources.ts"
import { galaxyPosition, systemPosition, type MapFocus } from "./shipGeometry.ts"

type GalaxyNavigationState = { focus?: MapFocus } & (
  | { type: "galaxy" }
  | { type: "star-system"; starId: StarId; transition: "entering" | "exiting" }
)

function initialView(stations: Stations, ship: ShipView | undefined, starId: StarId | undefined): GalaxyNavigationState {
  if (ship === undefined) {
    return starId === undefined ? { type: "galaxy" } : { type: "star-system", transition: "entering", starId }
  }
  if (ship.navigation.type === NavigationStateType.IN_TRANSIT) {
    return { type: "galaxy", focus: { point: galaxyPosition(ship), shipId: ship.id } }
  }

  const station = stations.bodies.get(BodyRef.id(ship.navigation.at))
  if (station === undefined) {
    return { type: "galaxy" }
  }
  return {
    type: "star-system",
    transition: "entering",
    starId: station.star.id,
    focus: { point: systemPosition(station.star, station.body), shipId: ship.id },
  }
}

type PlanetTarget = { readonly system: StarSystemView; readonly planet: PlanetView }

export function GalaxyPage(props: GalaxyPageProps): ReactElement {
  const submit = useSubmitOrderAction()
  const cancel = useCancelOrderAction()
  return <GalaxyViews {...props} actions={{ submit, cancel }} />
}
type GalaxyPageProps = {
  starId?: StarId | undefined
  shipId?: ShipId | undefined
  planetId: PlanetId | undefined
  onChangePlanet: (id: PlanetId | undefined) => void
}
export function GalaxyViews({
  actions,
  starId,
  shipId,
  planetId,
  onChangePlanet,
}: GalaxyPageProps & { actions?: OrderActions }): ReactElement {
  const { gameDetails, worldView } = usePlayGameContext()
  const stations = useStations()
  const scans = scanSources(worldView)
  const target = findPlanetTarget(worldView.galaxy.systems, planetId)
  const [view, setView] = useState<GalaxyNavigationState>(() =>
    initialView(
      stations,
      worldView.ships.find(({ id }) => id === shipId),
      starId,
    ),
  )
  const [galaxyResetSignal, setGalaxyResetSignal] = useState(0)
  const [starSystemResetSignal, setStarSystemResetSignal] = useState(0)
  const selectedSystem = view.type === "star-system" ? worldView.galaxy.systems.find(({ star }) => star.id === view.starId) : undefined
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

  function showStarSystem(id: StarId): void {
    setView({ type: "star-system", starId: id, transition: "entering" })
  }

  function selectBody(body: BodyRef): void {
    if (body.type === BodyRefType.PLANET) {
      onChangePlanet(body.planetId)
    } else {
      showStarSystem(body.starId)
    }
  }

  if (target !== undefined) {
    return (
      <PlanetDetails
        actions={actions}
        key={`${target.planet.id}/${worldView.turn}`}
        planet={target.planet}
        buildings={worldView.buildings.filter((building) => building.planetId === target.planet.id)}
        ownerName={getPlanetOwnerName(target.planet, gameDetails.players)}
        onBack={() => {
          showStarSystem(target.system.star.id)
          onChangePlanet(undefined)
        }}
      />
    )
  }

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div role="presentation" className="relative min-h-0 flex-1 overflow-hidden bg-[#03050a]">
        <div className="absolute inset-0">
          <div className="size-full inert:invisible" inert={selectedSystem !== undefined}>
            <GalaxyMap
              galaxy={worldView.galaxy}
              stations={stations}
              actions={actions}
              currentPlayerId={worldView.player.id}
              focus={view.type === "galaxy" ? view.focus : undefined}
              resetSignal={galaxyResetSignal}
              scans={scans}
              onSelectBody={selectBody}
            />
          </div>
          {selectedSystem !== undefined && (
            <div
              className={`absolute inset-0 bg-[#03050a] ${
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
                  key={selectedSystem.star.id}
                  system={selectedSystem}
                  scans={scans}
                  turn={worldView.turn}
                  stations={stations}
                  actions={actions}
                  players={gameDetails.players}
                  focus={view.focus}
                  resetSignal={starSystemResetSignal}
                  onSelectGalaxy={showGalaxy}
                  onSelectBody={selectBody}
                />
              </div>
            </div>
          )}
        </div>

        <MapOverlay selectedSystem={selectedSystem} showGalaxy={showGalaxy} resetView={resetView} />
      </div>
    </section>
  )
}

function MapOverlay({
  selectedSystem,
  showGalaxy,
  resetView,
}: {
  selectedSystem: StarSystemView | undefined
  showGalaxy: () => void
  resetView: () => void
}): ReactElement {
  return (
    <>
      {selectedSystem !== undefined && (
        <PlayHeading
          title={`System ${selectedSystem.star.coordinates.split(":", 2).join(":")}`}
          subtitle={formatCount(selectedSystem.planets.length, "planet")}
        />
      )}
      <div className="absolute top-[calc(var(--hud,60px)+1rem)] left-4 flex gap-2 [@media(max-height:640px)]:left-[calc(var(--dock,0px)+1rem)]">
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

function findPlanetTarget(systems: readonly StarSystemView[], planetId: PlanetId | undefined): PlanetTarget | undefined {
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

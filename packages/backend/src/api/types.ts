import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server"
import type { ObservationState } from "shared/domain/observations/ObservationState.ts"
import type { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import type { TrpcRouter } from "./createApi.ts"

type TrpcRouterInput = inferRouterInputs<TrpcRouter>
type TrpcRouterOutput = inferRouterOutputs<TrpcRouter>

// oxlint-disable-next-line eslint-js/no-restricted-syntax -- The frontend tRPC client imports its router type through @api-types.
export type { TrpcRouter } from "./createApi.ts"

export type GameDetails = TrpcRouterOutput["games"]["getDetails"]
export type GameStatus = GameDetails["status"]
export type GameDetailsPlayer = GameDetails["creator"]
export type GameConfigurationDetails = GameDetails["configuration"]
export type GameListing = TrpcRouterOutput["games"]["getListings"][number]

export type OrdersForTurn = TrpcRouterOutput["gameplay"]["orders"] extends AsyncIterable<infer Snapshot> ? Snapshot : never
export type TurnState = TrpcRouterOutput["gameplay"]["turnState"] extends AsyncIterable<infer Snapshot> ? Snapshot : never

export type WorldView = TrpcRouterOutput["gameplay"]["getWorldView"]
export type PlayerView = WorldView["player"]
export type OpponentView = WorldView["opponents"][keyof WorldView["opponents"]]

export type GalaxyView = WorldView["galaxy"]
export type StarSystemView = GalaxyView["systems"][number]

export type StarView = StarSystemView["star"]
export type UnknownStarView = Extract<StarView, { state: typeof ObservationState.UNKNOWN }>
export type KnownStarView = Exclude<StarView, UnknownStarView>

export type PlanetView = StarSystemView["planets"][number]
export type UnknownPlanetView = Extract<PlanetView, { state: typeof ObservationState.UNKNOWN }>
export type KnownPlanetView = Exclude<PlanetView, UnknownPlanetView>
export type PlanetBiome = KnownPlanetView["biome"]
export type PlanetSize = PlanetView["size"]

export type ResourceView = WorldView["inventory"][number]
export type ShipView = WorldView["ships"][number]
export type ShipNavigationView = ShipView["navigation"]
export type StationedNavigationView = Extract<ShipNavigationView, { type: typeof NavigationStateType.STATIONED }>
export type InTransitNavigationView = Extract<ShipNavigationView, { type: typeof NavigationStateType.IN_TRANSIT; destination: unknown }>
export type OpponentInTransitNavigationView = Extract<
  ShipNavigationView,
  { type: typeof NavigationStateType.IN_TRANSIT; orientationDegrees: number }
>
export type StationedShipView = ShipView & { navigation: StationedNavigationView }

export type BuildingView = WorldView["buildings"][number]

export type FinishOnboardingRequest = TrpcRouterInput["accounts"]["finishOnboarding"]

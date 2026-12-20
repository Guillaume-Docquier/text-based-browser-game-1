import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server"
import type { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import type { ObservationState } from "shared/game-rules/visibility/VisibilityRules.ts"
import type { TrpcRouter } from "./createApi.ts"

type TrpcRouterInput = inferRouterInputs<TrpcRouter>
type TrpcRouterOutput = inferRouterOutputs<TrpcRouter>

// oxlint-disable-next-line eslint-js/no-restricted-syntax -- The frontend tRPC client imports its router type through @api-types.
export type { TrpcRouter } from "./createApi.ts"

export type GameDetails = TrpcRouterOutput["games"]["getDetails"]
export type GameStatus = GameDetails["status"]
export type Player = GameDetails["creator"]

export type GameConfigurationDetails = GameDetails["configuration"]
export type GameListing = TrpcRouterOutput["games"]["getListings"][number]

export type OrdersForTurn = TrpcRouterOutput["gameplay"]["orders"] extends AsyncIterable<infer Snapshot> ? Snapshot : never
export type TurnState = TrpcRouterOutput["gameplay"]["turnState"] extends AsyncIterable<infer Snapshot> ? Snapshot : never
export type PlayerView = TrpcRouterOutput["gameplay"]["getPlayerView"]
export type Ship = PlayerView["ships"][number]
export type StationedShip = Ship & { navigation: Extract<Ship["navigation"], { type: typeof NavigationStateType.STATIONED }> }
export type Building = PlayerView["buildings"][number]
export type Galaxy = PlayerView["galaxy"]
export type StarSystem = Galaxy["systems"][number]
export type Star = StarSystem["star"]
export type UnknownStar = Extract<Star, { state: typeof ObservationState.UNKNOWN }>
export type KnownStar = Exclude<Star, UnknownStar>
export type Planet = StarSystem["planets"][number]
export type UnknownPlanet = Extract<Planet, { state: typeof ObservationState.UNKNOWN }>
export type KnownPlanet = Exclude<Planet, UnknownPlanet>
export type PlanetBiome = KnownPlanet["biome"]
export type PlanetSize = Planet["size"]

export type FinishOnboardingRequest = TrpcRouterInput["accounts"]["finishOnboarding"]

import { Assert, type Rng } from "@guillaume-docquier/tools-ts"
import { v5 } from "uuid"
import { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import { buildingToEffects } from "#shared/game-rules/buildings/buildingToEffects.ts"
import type { Effect } from "#shared/game-rules/effects/Effect.ts"
import { EffectType } from "#shared/game-rules/effects/EffectType.ts"
import { orderToEffects } from "#shared/game-rules/orders/orderToEffects.ts"
import { shipToEffects } from "#shared/game-rules/ships/shipToEffects.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"
import { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { PlayerDelta } from "#shared/turn-resolution/game-state-deltas/PlayerDelta.ts"
import type { GameState } from "#shared/turn-resolution/GameState.ts"

export function resolveTurn(gameState: GameState, _rng: Rng): GameStateDelta {
  const planetsById = new Map(gameState.planets.map((planet) => [planet.id, planet]))

  const bodies = new Map([...gameState.stars, ...gameState.planets].map((body) => [body.id, body]))
  const ships = new Map(gameState.ships.map((ship) => [ship.id, ship]))
  const effects = [
    ...gameState.orders.flatMap((order) => orderToEffects(order, { ships, bodies })),
    ...gameState.ships.flatMap((ship) => shipToEffects(ship, bodies)),
    ...gameState.buildings.flatMap((building) =>
      // oxlint-disable-next-line typescript/no-non-null-assertion -- All buildings are expected to be on planets
      buildingToEffects({ playerId: planetsById.get(building.planetId)!.ownerPlayerId, building }),
    ),
  ]

  const gameStateDelta = GameStateDelta.create(gameState)
  for (const effect of effects) {
    applyEffect(gameStateDelta, effect)
  }

  return gameStateDelta
}

function applyEffect(gameStateDelta: GameStateDelta, effect: Effect): void {
  switch (effect.type) {
    case EffectType.MOVE_SHIP:
      gameStateDelta.movedShips.push(effect.ship)
      break
    case EffectType.SPEND_CREDITS: {
      const playerDelta = gameStateDelta.players.getOrInsertComputed(effect.playerId, () => PlayerDelta.create(effect.playerId))
      playerDelta.creditsDelta = CreditsDelta.create(playerDelta.creditsDelta - effect.credits)
      break
    }
    case EffectType.GRANT_CREDITS: {
      const playerDelta = gameStateDelta.players.getOrInsertComputed(effect.playerId, () => PlayerDelta.create(effect.playerId))
      playerDelta.creditsDelta = CreditsDelta.create(playerDelta.creditsDelta + effect.credits)
      break
    }
    case EffectType.BUILD_STRUCTURE: {
      gameStateDelta.newBuildings.push({
        id: BuildingId.create(makeDeterministicId(`building-${effect.planetId}-${effect.area}-${effect.sourceRef}`)),
        planetId: effect.planetId,
        area: effect.area,
        type: effect.buildingType,
      })
      break
    }
    default:
      Assert.isExhausted(effect)
  }
}

function makeDeterministicId(ref: string): string {
  return v5(ref, v5.URL)
}

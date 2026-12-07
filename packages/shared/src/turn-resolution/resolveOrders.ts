import { Assert, Range, Result, type Rng } from "@guillaume-docquier/tools-ts"
import { addCredits } from "#shared/domain/games/credits.ts"
import type { OrderId } from "#shared/domain/orders/Order.ts"
import { OrderRules, type OrderEffect, type Reservations } from "#shared/domain/orders/orderRules.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { BuildingDefinitions } from "#shared/domain/world/buildings/buildingDefinitions.ts"
import type { TurnState } from "./TurnState.ts"

type Award = { orderId: OrderId; playerId: PlayerId; effect: OrderEffect }
type Contests = Map<string, Map<string, Award[]>>

function enterContest(contests: Contests, target: string, contender: string, award: Award): void {
  const participants = contests.get(target) ?? new Map<string, Award[]>()
  const effects = participants.get(contender) ?? []
  effects.push(award)
  participants.set(contender, effects)
  contests.set(target, participants)
}

function awardContests(contests: Contests, rng: Rng): Award[] {
  const awards: Award[] = []
  for (const target of Array.from(contests.keys()).sort()) {
    const participants = contests.get(target)
    Assert.isDefined(participants)
    const candidates = Array.from(participants.keys()).sort()
    const index = candidates.length === 1 ? 0 : rng.int(Range.integer({ min: 0, max: candidates.length - 1 }))
    const winner = candidates[index]
    Assert.isDefined(winner)
    const won = participants.get(winner)
    Assert.isDefined(won)
    awards.push(...won)
  }
  return awards
}

function acceptedEffects(state: TurnState, definitions: BuildingDefinitions): Award[] {
  const awards: Award[] = []
  const scoped = state.orders.filter((order) => order.gameId === state.gameId && order.turn === state.turn)
  const byPlayer = Map.groupBy(scoped, (order) => order.playerId)
  for (const { id: playerId, balance } of state.players.toSorted((a, b) => a.id.localeCompare(b.id))) {
    const orders = byPlayer.get(playerId)
    if (orders === undefined) {
      continue
    }
    const rules = new OrderRules({ ...state, playerId, balance }, definitions)
    const reserved: Reservations[] = []
    let available = balance
    for (const order of orders.toSorted((a, b) => a.id.localeCompare(b.id))) {
      const preview = rules.evaluate(order.payload, available, reserved)
      if (Result.isFailure(preview)) {
        continue
      }
      const { reservations, effects } = preview.value
      reserved.push(reservations)
      available = addCredits(available, -reservations.cost)
      for (const effect of effects) {
        awards.push({ orderId: order.id, playerId, effect })
      }
    }
  }
  return awards
}

export function resolveOrders(state: TurnState, rng: Rng, definitions: BuildingDefinitions): Award[] {
  const exact: Award[] = []
  const planets: Contests = new Map()
  const items: Contests = new Map()
  for (const award of acceptedEffects(state, definitions)) {
    const { effect, playerId } = award
    if (effect.type === "transferItem" && effect.claim !== undefined) {
      Assert.isTrue(effect.to.kind === "cargo")
      enterContest(items, effect.claim.itemId, effect.to.shipId, award)
    } else if ("claim" in effect && effect.claim?.type === "planet") {
      enterContest(planets, effect.claim.planetId, playerId, award)
    } else {
      exact.push(award)
    }
  }
  return [...exact, ...awardContests(planets, rng), ...awardContests(items, rng)]
}

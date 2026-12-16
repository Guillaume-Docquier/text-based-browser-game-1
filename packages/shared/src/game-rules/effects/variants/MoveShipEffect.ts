import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { EffectType } from "../EffectType.ts"
export type MoveShipEffect = { type: typeof EffectType.MOVE_SHIP; sourceRef: string; ship: Ship }

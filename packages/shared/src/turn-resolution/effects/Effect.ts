import type { BuildShipEffect } from "#shared/turn-resolution/effects/variants/BuildShipEffect.ts"
import type { BuildStructureEffect } from "#shared/turn-resolution/effects/variants/BuildStructureEffect.ts"
import type { CreditTransactionEffect } from "#shared/turn-resolution/effects/variants/CreditTransactionEffect.ts"
import type { MoveShipEffect } from "#shared/turn-resolution/effects/variants/MoveShipEffect.ts"
import type { RemoveShipEffect } from "#shared/turn-resolution/effects/variants/RemoveShipEffect.ts"
import type { SetPlanetOwnerEffect } from "#shared/turn-resolution/effects/variants/SetPlanetOwnerEffect.ts"
import type { ExtractMetalEffect } from "./variants/ExtractMetalEffect.ts"
import type { TransferResourceEffect } from "./variants/TransferResourceEffect.ts"

export type Effect =
  | CreditTransactionEffect
  | BuildShipEffect
  | BuildStructureEffect
  | MoveShipEffect
  | RemoveShipEffect
  | SetPlanetOwnerEffect
  | ExtractMetalEffect
  | TransferResourceEffect

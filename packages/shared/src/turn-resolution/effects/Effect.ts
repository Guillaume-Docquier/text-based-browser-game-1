import type { BuildShipEffect } from "#shared/turn-resolution/effects/variants/BuildShipEffect.ts"
import type { BuildStructureEffect } from "#shared/turn-resolution/effects/variants/BuildStructureEffect.ts"
import type { GrantCreditsEffect } from "#shared/turn-resolution/effects/variants/GrantCreditsEffect.ts"
import type { MoveShipEffect } from "#shared/turn-resolution/effects/variants/MoveShipEffect.ts"
import type { RemoveShipEffect } from "#shared/turn-resolution/effects/variants/RemoveShipEffect.ts"
import type { SetPlanetOwnerEffect } from "#shared/turn-resolution/effects/variants/SetPlanetOwnerEffect.ts"
import type { SpendCreditsEffect } from "#shared/turn-resolution/effects/variants/SpendCreditsEffect.ts"

export type Effect =
  | SpendCreditsEffect
  | GrantCreditsEffect
  | BuildShipEffect
  | BuildStructureEffect
  | MoveShipEffect
  | RemoveShipEffect
  | SetPlanetOwnerEffect

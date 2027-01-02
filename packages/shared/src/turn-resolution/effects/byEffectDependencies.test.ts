import { describe, it, expect } from "vitest"
import { createClaimPlanetOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"
import { byEffectDependencies } from "./byEffectDependencies.ts"
import { RemoveShipEffect } from "./variants/RemoveShipEffect.ts"
import { TransferResourceEffect } from "./variants/TransferResourceEffect.ts"

describe("byEffectDependencies", () => {
  it("should move claim cargo before removing the ship even when removal was planned first", () => {
    // Arrange
    const claim = createClaimPlanetOrderStub()
    const removal = RemoveShipEffect.create({ sourceRef: claim.id, shipId: claim.shipId })
    const transfer = TransferResourceEffect.create({
      sourceRef: claim.id,
      resourceId: ResourceId.create(),
      to: InventoryRef.planet({ planetId: PlanetId.create() }),
    })
    // Act
    const effects = [removal, transfer].sort(byEffectDependencies)
    // Assert
    expect(effects).toStrictEqual([transfer, removal])
  })
})

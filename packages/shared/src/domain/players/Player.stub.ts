import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v4 } from "uuid"
import { Credits } from "#shared/domain/players/Credits.ts"
import { PlayerSchema, type Player } from "#shared/domain/players/Player.ts"
import { PlayerColor } from "#shared/domain/players/PlayerColor.ts"

export function createPlayerStub(overrides: Partial<UnbrandedProperties<Player>> = {}): Player {
  return typedParse(PlayerSchema, {
    id: v4(),
    alias: "Alice",
    color: PlayerColor.TURQUOISE,
    credits: Credits.create(0),
    ...overrides,
  })
}

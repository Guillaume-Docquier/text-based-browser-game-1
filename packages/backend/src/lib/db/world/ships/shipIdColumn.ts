import { uuid } from "drizzle-orm/pg-core"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let drizzle inference do the work
export const shipIdColumn = (name: string) => uuid(name).$type<ShipId>()

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let drizzle inference do the work
export const shipIdsColumn = (name: string) => shipIdColumn(name).array().$type<ShipId[]>()

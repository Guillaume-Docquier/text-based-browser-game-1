import { uuid } from "drizzle-orm/pg-core"
import type { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let drizzle inference do the work
export const buildingIdColumn = (name: string) => uuid(name).$type<BuildingId>()

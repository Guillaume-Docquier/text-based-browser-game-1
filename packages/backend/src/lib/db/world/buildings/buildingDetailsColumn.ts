import { jsonb } from "drizzle-orm/pg-core"
import type { BuildingDetails } from "shared/domain/world/buildings/BuildingDetails.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let Drizzle infer the column builder type.
export const buildingDetailsColumn = (name: string) => jsonb(name).$type<Omit<BuildingDetails, "type">>()

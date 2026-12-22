import { jsonb } from "drizzle-orm/pg-core"
import type { Building } from "shared/domain/world/buildings/Building.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let Drizzle infer the column builder type.
export const buildingsColumn = (name: string) => jsonb(name).$type<readonly Building[]>()

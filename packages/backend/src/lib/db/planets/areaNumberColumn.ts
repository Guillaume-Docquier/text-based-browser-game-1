import { integer } from "drizzle-orm/pg-core"
import type { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let drizzle inference do the work
export const areaNumberColumn = (name: string) => integer(name).$type<AreaNumber>()

import { integer } from "drizzle-orm/pg-core"
import type { PositiveInteger } from "shared/domain/PositiveInteger.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let drizzle inference do the work
export const positiveIntegerColumn = (name: string) => integer(name).$type<PositiveInteger>()

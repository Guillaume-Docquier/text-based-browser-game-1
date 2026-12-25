import { integer } from "drizzle-orm/pg-core"
import type { NonNegativeInteger } from "shared/domain/NonNegativeInteger.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let drizzle inference do the work
export const nonNegativeIntegerColumn = (name: string) => integer(name).$type<NonNegativeInteger>()

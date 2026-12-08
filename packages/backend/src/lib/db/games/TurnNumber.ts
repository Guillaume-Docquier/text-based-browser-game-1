import { integer } from "drizzle-orm/pg-core"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let drizzle inference do the work
export const turnNumberColumn = (name: string) => integer(name).$type<TurnNumber>()

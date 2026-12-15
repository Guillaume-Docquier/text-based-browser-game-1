import { integer } from "drizzle-orm/pg-core"
import type { Credits } from "shared/domain/players/Credits.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let drizzle inference do the work
export const creditsColumn = (name: string) => integer(name).$type<Credits>()

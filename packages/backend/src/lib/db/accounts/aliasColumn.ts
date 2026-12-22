import { text } from "drizzle-orm/pg-core"
import type { Alias } from "shared/domain/accounts/Alias.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let Drizzle infer the column builder type.
export const aliasColumn = (name: string) => text(name).$type<Alias>()

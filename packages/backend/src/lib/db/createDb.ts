import { Result } from "@guillaume-docquier/tools-ts"
import { drizzle } from "drizzle-orm/node-postgres"
import type { PgTransactionConfig } from "drizzle-orm/pg-core"

export type Database = ReturnType<typeof createDb>
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0]

export type CreateTransaction = <T>(operation: (tx: Transaction) => Promise<T>, config?: PgTransactionConfig) => Promise<Result<T, Error>>
export function createCreateTransaction(db: Database): CreateTransaction {
  return async (operation, config) => await Result.tryCatch(db.transaction(operation, config))
}

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let Drizzle inference do the work
export function createDb({ databaseUrl }: { databaseUrl: string }) {
  return drizzle({
    // CONSTRAINT: ssl is not needed for internal Railway network
    connection: {
      connectionString: databaseUrl,
    },
  })
}

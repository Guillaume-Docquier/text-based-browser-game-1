import { TypeGuard } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Preserve the subscription output schema inferred by Zod.
export function snapshotStream<T>(schema: z.ZodType<T>) {
  return z
    .custom<AsyncIterable<unknown>>((value) => TypeGuard.isRecord(value) && TypeGuard.isFunction(value[Symbol.asyncIterator]))
    .transform(async function* (snapshots): AsyncGenerator<T> {
      for await (const snapshot of snapshots) {
        yield schema.parse(snapshot)
      }
    })
}

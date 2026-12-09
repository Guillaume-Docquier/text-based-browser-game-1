import { TypeGuard } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Preserve the Zod stream schema inference.
export function streamedOutput<T>(schema: z.ZodType<T>) {
  return z
    .custom<AsyncIterable<unknown>>((value) => TypeGuard.isRecord(value) && TypeGuard.isFunction(value[Symbol.asyncIterator]))
    .transform(async function* (outputs): AsyncGenerator<T> {
      for await (const output of outputs) {
        yield schema.parse(output)
      }
    })
}

import { IntegerSchema, PositiveNumberSchema, typedParse } from "@guillaume-docquier/tools-ts/schemas"
import type { z } from "zod"

export const PositiveIntegerSchema = IntegerSchema.and(PositiveNumberSchema)
export type PositiveInteger = z.infer<typeof PositiveIntegerSchema>
export const PositiveInteger = {
  create: (value: number): PositiveInteger => typedParse(PositiveIntegerSchema, value),
}

import { IntegerSchema, NonNegativeNumberSchema, typedParse } from "@guillaume-docquier/tools-ts/schemas"
import type { z } from "zod"

export const NonNegativeIntegerSchema = IntegerSchema.and(NonNegativeNumberSchema)
export type NonNegativeInteger = z.infer<typeof NonNegativeIntegerSchema>
export const NonNegativeInteger = {
  create: (value: number): NonNegativeInteger => typedParse(NonNegativeIntegerSchema, value),
}

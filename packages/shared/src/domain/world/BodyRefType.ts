import type { Enumify } from "@guillaume-docquier/tools-ts"

export type BodyRefType = Enumify<typeof BodyRefType>
export const BodyRefType = {
  STAR: "STAR",
  PLANET: "PLANET",
} as const

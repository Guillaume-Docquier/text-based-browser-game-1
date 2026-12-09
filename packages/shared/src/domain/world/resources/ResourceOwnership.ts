import type { Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type ResourceOwnership = Enumify<typeof ResourceOwnership>
export const ResourceOwnership = {
  PRIVATE: "PRIVATE",
  PUBLIC: "PUBLIC",
} as const
export const ResourceOwnershipSchema = z.enum(ResourceOwnership)

import type { Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type ResourceType = Enumify<typeof ResourceType>
export const ResourceType = { METAL: "METAL" } as const
export const ResourceTypeSchema = z.enum(ResourceType)

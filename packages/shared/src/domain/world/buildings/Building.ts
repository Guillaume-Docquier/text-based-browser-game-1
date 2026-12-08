import { z } from "zod"
import { CommandCenterSchema } from "#shared/domain/world/buildings/variants/CommandCenter.ts"

export type Building = z.infer<typeof BuildingSchema>
export const BuildingSchema = z.discriminatedUnion("type", [CommandCenterSchema])

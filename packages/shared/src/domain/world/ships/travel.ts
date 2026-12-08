import { z } from "zod"

export const BodyRefSchema = z.object({ kind: z.enum(["star", "planet"]), id: z.string().min(1) })
export type BodyRef = z.infer<typeof BodyRefSchema>
export function bodyRef({ kind, id }: BodyRef): BodyRef {
  return { kind, id }
}
export const TravelBodySchema = BodyRefSchema.extend({ name: z.string(), coordinates: z.string(), x: z.number(), y: z.number() })
export type TravelBody = z.infer<typeof TravelBodySchema>
export const TravelRouteSchema = z.object({
  origin: TravelBodySchema,
  destination: TravelBodySchema,
  distance: z.number().nonnegative(),
  speed: z.number().positive(),
  turns: z.int().nonnegative(),
  cost: z.number().nonnegative(),
})
export type TravelRoute = z.infer<typeof TravelRouteSchema>
export const TripSchema = z.object({ route: TravelRouteSchema, completedTurns: z.int().positive() })
export type Trip = z.infer<typeof TripSchema>

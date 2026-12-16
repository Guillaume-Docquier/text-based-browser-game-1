import { z } from "zod"
import { BodyRefSchema } from "#shared/domain/world/BodyRef.ts"
import { NavigationStateType } from "./NavigationStateType.ts"

type Stationed = z.infer<typeof StationedSchema>
const StationedSchema = z.strictObject({ type: z.literal(NavigationStateType.STATIONED), at: BodyRefSchema })

export type InTransit = z.infer<typeof InTransitSchema>
const InTransitSchema = z.strictObject({
  type: z.literal(NavigationStateType.IN_TRANSIT),
  speed: z.number(),
  turnsTraveled: z.number(),
  origin: BodyRefSchema,
  destination: BodyRefSchema,
})

export type NavigationState = z.infer<typeof NavigationStateSchema>
export const NavigationStateSchema = z.discriminatedUnion("type", [StationedSchema, InTransitSchema])
export const NavigationState = {
  stationed: ({ at }: Omit<Stationed, "type">): Stationed => ({ type: NavigationStateType.STATIONED, at }),
  inTransit: ({ origin, destination, speed, turnsTraveled }: Omit<InTransit, "type">): InTransit => ({
    type: NavigationStateType.IN_TRANSIT,
    speed,
    turnsTraveled,
    origin,
    destination,
  }),
}

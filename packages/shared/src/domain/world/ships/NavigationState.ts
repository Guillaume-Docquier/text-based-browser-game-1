import { z } from "zod"
import { BodyRefSchema } from "#shared/domain/world/BodyRef.ts"
import { NavigationStateType } from "./NavigationStateType.ts"

export type Stationed = z.infer<typeof StationedSchema>
const StationedSchema = z.strictObject({ type: z.literal(NavigationStateType.STATIONED), at: BodyRefSchema })

export type InTransit = z.infer<typeof InTransitSchema>
const InTransitSchema = z.strictObject({
  type: z.literal(NavigationStateType.IN_TRANSIT),
  turnsTraveled: z.int().nonnegative(),
  turnsRequired: z.int().positive(),
  origin: BodyRefSchema,
  destination: BodyRefSchema,
})

export type NavigationState = z.infer<typeof NavigationStateSchema>
export const NavigationStateSchema = z.discriminatedUnion("type", [StationedSchema, InTransitSchema])
export const NavigationState = {
  isStationed: (navigationState: NavigationState): navigationState is Stationed => navigationState.type === NavigationStateType.STATIONED,
  stationed: ({ at }: Omit<Stationed, "type">): Stationed => ({ type: NavigationStateType.STATIONED, at }),
  inTransit: ({ origin, destination, turnsTraveled, turnsRequired }: Omit<InTransit, "type">): InTransit => ({
    type: NavigationStateType.IN_TRANSIT,
    turnsTraveled,
    turnsRequired,
    origin,
    destination,
  }),
}

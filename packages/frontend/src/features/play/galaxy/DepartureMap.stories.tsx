import { Assert } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { FittedDepartureMap } from "./DepartureMap.tsx"
import { arrivalSystem, crossSystemOrders, departureSystem } from "./mapOrders.stub.ts"

const departure = crossSystemOrders.departures[0]
Assert.isDefined(departure)
const meta = {
  title: "Application/Departure Map",
  component: FittedDepartureMap,
  args: { departure, galaxy: { systems: [departureSystem, arrivalSystem] } },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof FittedDepartureMap>

export default meta
export const Interactive: StoryObj<typeof meta> = {}

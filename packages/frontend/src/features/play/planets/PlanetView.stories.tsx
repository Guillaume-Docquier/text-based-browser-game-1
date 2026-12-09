import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import type { Meta, StoryObj } from "@storybook/react-vite"
import type { ReactElement } from "react"
import { BuildingSchema } from "shared/domain/world/buildings/Building.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { fn } from "storybook/test"
import { PlanetView } from "./PlanetView.tsx"

const meta = {
  title: "Application/PlanetView",
  component: PlanetView,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-screen">
        <Story />
      </div>
    ),
  ],
  args: {
    planet: createPlanetStub({
      id: "terra",
      name: "Terra",
      coordinates: "1:2:1",
      size: PlanetSize.LARGE,
      area: 19,
      metalProduction: 8,
      metalDeposit: 1240,
    }),
    buildings: [
      typedParse(BuildingSchema, {
        id: "50492218-8a1e-40e7-b7f9-bdc4fa01b13e",
        planetId: "terra",
        area: 1,
        type: BuildingType.COMMAND_CENTER,
        details: {},
      }),
    ],
    ownerName: "Mira",
    onBack: fn(),
  },
} satisfies Meta<typeof PlanetView>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = {}
export const Unclaimed: Story = {
  args: { buildings: [], planet: createPlanetStub({ id: "atlas", name: "Atlas", area: 2, metalDeposit: 0 }), ownerName: undefined },
}

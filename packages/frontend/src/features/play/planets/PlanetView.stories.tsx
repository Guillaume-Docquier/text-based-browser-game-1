import type { Meta, StoryObj } from "@storybook/react-vite"
import type { ReactElement } from "react"
import { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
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
      {
        id: BuildingId.create(),
        planetId: PlanetId.create(),
        area: AreaNumber.create(1),
        type: BuildingType.COMMAND_CENTER,
      },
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

export const CommandCenter: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 1" }))
  },
}

export const TradeCenter: Story = {
  args: {
    buildings: [{ ...meta.args.buildings[0], type: BuildingType.TRADE_CENTER, area: AreaNumber.create(3) }],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 3" }))
  },
}

export const Shipyard: Story = {
  args: {
    buildings: [{ ...meta.args.buildings[0], type: BuildingType.SHIPYARD, area: AreaNumber.create(2) }],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 2" }))
  },
}

export const Mine: Story = {
  args: {
    buildings: [{ ...meta.args.buildings[0], type: BuildingType.MINE, area: AreaNumber.create(4) }],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 4" }))
  },
}

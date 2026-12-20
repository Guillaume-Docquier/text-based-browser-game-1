import { noop } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { PlanetHex, type PlanetHexContent } from "./PlanetHex.tsx"

const meta = {
  title: "Application/PlanetHex",
  component: PlanetHex,
  parameters: { layout: "centered" },
} satisfies Meta<typeof PlanetHex>
export default meta

const contents: ReadonlyArray<PlanetHexContent | undefined> = [
  undefined,
  { state: "draft", buildingType: BuildingType.TRADE_CENTER },
  { state: "committed", buildingType: BuildingType.TRADE_CENTER },
  { state: "built", buildingType: BuildingType.TRADE_CENTER },
]

export const Interactive: StoryObj = {
  render: () => (
    <div className="grid w-[min(30rem,90vw)] grid-cols-4 gap-3">
      {[false, true].map((selected, row) =>
        contents.map((content, column) => (
          <div key={`${row}-${content?.state ?? "empty"}`} className="aspect-[1.1547]">
            <PlanetHex
              area={row * contents.length + column + 1}
              content={content}
              showBuildPrompt
              selected={selected}
              onPreview={noop}
              onSelect={noop}
            />
          </div>
        )),
      )}
    </div>
  ),
}

export const EmptyWithoutBuildPrompt: StoryObj<typeof meta> = {
  args: { area: 1, content: undefined, showBuildPrompt: false, selected: false, onPreview: noop, onSelect: noop },
  render: (args) => (
    <div className="aspect-[1.1547] w-28">
      <PlanetHex {...args} />
    </div>
  ),
}

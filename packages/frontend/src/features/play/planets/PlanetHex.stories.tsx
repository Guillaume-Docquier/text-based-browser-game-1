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

const tiles: ReadonlyArray<{ content: PlanetHexContent | undefined; showBuildPrompt: boolean }> = [
  { content: undefined, showBuildPrompt: false },
  { content: undefined, showBuildPrompt: true },
  { content: { state: "draft", buildingType: BuildingType.TRADE_CENTER }, showBuildPrompt: true },
  { content: { state: "committed", buildingType: BuildingType.TRADE_CENTER }, showBuildPrompt: true },
  { content: { state: "built", buildingType: BuildingType.TRADE_CENTER }, showBuildPrompt: true },
]

export const Interactive: StoryObj = {
  render: () => (
    <div className="grid w-[min(38rem,90vw)] grid-cols-5 gap-3">
      {[false, true].map((selected, row) =>
        tiles.map((tile, column) => (
          <div key={`${row}-${tile.content?.state ?? (tile.showBuildPrompt ? "build" : "empty")}`} className="aspect-[1.1547]">
            <PlanetHex area={row * tiles.length + column + 1} {...tile} selected={selected} onPreview={noop} onSelect={noop} />
          </div>
        )),
      )}
    </div>
  ),
}

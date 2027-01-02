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

const tiles: Record<string, { content: PlanetHexContent | undefined; showBuildPrompt: boolean }> = {
  empty: { content: undefined, showBuildPrompt: false },
  build: { content: undefined, showBuildPrompt: true },
  draft: { content: { type: "construction", state: "draft", buildingType: BuildingType.TRADE_CENTER }, showBuildPrompt: true },
  committed: { content: { type: "construction", state: "committed", buildingType: BuildingType.TRADE_CENTER }, showBuildPrompt: true },
  built: { content: { type: "building", buildingType: BuildingType.TRADE_CENTER }, showBuildPrompt: true },
}

export const Interactive: StoryObj = {
  render: () => (
    <div className="grid w-[min(38rem,90vw)] grid-cols-5 gap-3">
      {[false, true].map((selected, row) =>
        Object.entries(tiles).map(([name, tile], column, entries) => (
          <div key={`${row}-${name}`} className="aspect-[1.1547]">
            <PlanetHex area={row * entries.length + column + 1} {...tile} selected={selected} onPreview={noop} onSelect={noop} />
          </div>
        )),
      )}
    </div>
  ),
}

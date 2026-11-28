import type { Meta, StoryObj } from "@storybook/react-vite"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { PlayerScores } from "./PlayerScores.tsx"
const alice = createPlayerStub()
const bob = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002", alias: "Bob" })
const meta = {
  title: "Application/Contribution points",
  component: PlayerScores,
  args: { players: [alice, bob], scores: { [alice.id]: { production: 4 }, [bob.id]: { production: 0 } } },
} satisfies Meta<typeof PlayerScores>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = {}

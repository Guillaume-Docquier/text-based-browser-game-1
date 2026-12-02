import type { Meta, StoryObj } from "@storybook/react-vite"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { PlayerScores } from "./PlayerScores.tsx"
const alice = createPlayerStub()
const bob = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002", alias: "Bob" })
const meta = {
  title: "Application/Contribution points",
  component: PlayerScores,
  args: {
    players: [alice, bob],
    scores: {
      [alice.id]: { production: 4, refining: 0, transport: { numerator: "1", denominator: "3" } },
      [bob.id]: { production: 0, refining: 2, transport: { numerator: "2", denominator: "3" } },
    },
  },
} satisfies Meta<typeof PlayerScores>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = {}
const cam = createPlayerStub({ id: "00000000-0000-4000-8000-000000000003", alias: "Cam" })
const dee = createPlayerStub({ id: "00000000-0000-4000-8000-000000000004", alias: "Dee" })
const eva = createPlayerStub({ id: "00000000-0000-4000-8000-000000000005", alias: "Eva" })
export const CloseShares: Story = {
  args: {
    players: [alice, bob, cam, dee, eva],
    scores: {
      [alice.id]: { production: 0, refining: 2, transport: { numerator: "49999", denominator: "100000" } },
      [bob.id]: { production: 0, refining: 2, transport: { numerator: "50001", denominator: "100000" } },
      [cam.id]: { production: 0, refining: 2, transport: { numerator: "49999", denominator: "100000" } },
      [dee.id]: { production: 0, refining: 2, transport: { numerator: "0", denominator: "1" } },
      [eva.id]: { production: 0, refining: 2, transport: { numerator: "1", denominator: "100000000000000000000" } },
    },
  },
}
export const JointWinners: Story = {
  args: {
    players: [dee, cam, bob, alice],
    scores: {
      [alice.id]: { production: 10, refining: 0, transport: { numerator: "1550001", denominator: "100000" } },
      [bob.id]: { production: 12, refining: 2, transport: { numerator: "1150001", denominator: "100000" } },
      [cam.id]: { production: 11, refining: 2, transport: { numerator: "1249999", denominator: "100000" } },
      [dee.id]: { production: 4, refining: 10, transport: { numerator: "1149999", denominator: "100000" } },
    },
    standings: [
      { playerId: alice.id, rank: 1, total: { numerator: "2550001", denominator: "100000" } },
      { playerId: bob.id, rank: 1, total: { numerator: "2550001", denominator: "100000" } },
      { playerId: cam.id, rank: 3, total: { numerator: "2549999", denominator: "100000" } },
      { playerId: dee.id, rank: 3, total: { numerator: "2549999", denominator: "100000" } },
    ],
    currentPlayerId: cam.id,
  },
}

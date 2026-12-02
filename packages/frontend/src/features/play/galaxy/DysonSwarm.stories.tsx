import type { Meta, StoryObj } from "@storybook/react-vite"
import { DysonSwarm } from "./DysonSwarm.tsx"
const meta = { title: "Application/Dyson swarm", component: DysonSwarm, args: { swarm: { progress: 7, target: 24 } } } satisfies Meta<
  typeof DysonSwarm
>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = {}
export const TargetReached: Story = { args: { swarm: { progress: 27, target: 24 } } }

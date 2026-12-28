import type { Meta, StoryObj } from "@storybook/react-vite"
import { CreditBalance } from "./CreditBalance.tsx"

const meta = {
  title: "Application/Credit Balance",
  component: CreditBalance,
  args: { total: 1000, committed: 0, drafted: 0 },
} satisfies Meta<typeof CreditBalance>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {}

export const PartiallyCommitted: Story = {
  args: { committed: 400 },
}

export const DraftedCost: Story = {
  args: { committed: 250, drafted: 150 },
}

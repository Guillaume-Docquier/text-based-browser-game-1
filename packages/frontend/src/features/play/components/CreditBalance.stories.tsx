import type { Meta, StoryObj } from "@storybook/react-vite"
import { CreditBalance } from "./CreditBalance.tsx"

const meta = {
  title: "Application/Credit Balance",
  component: CreditBalance,
  args: { available: 100, total: 100 },
} satisfies Meta<typeof CreditBalance>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {}

export const PartiallyCommitted: Story = {
  args: { available: 66 },
}

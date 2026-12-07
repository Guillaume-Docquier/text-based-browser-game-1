import type { Meta, StoryObj } from "@storybook/react-vite"
import { CreditBalance } from "./CreditBalance.tsx"

const meta = {
  title: "Application/Credit Balance",
  component: CreditBalance,
  args: { available: "100", total: "100" },
} satisfies Meta<typeof CreditBalance>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {}

export const PartiallyCommitted: Story = { args: { available: "66" } }

export const Draft: Story = { args: { available: "66", draft: { cost: 20, remaining: "46", affordable: true } } }

export const Insufficient: Story = { args: { available: "5", draft: { cost: 20, remaining: "-15", affordable: false } } }

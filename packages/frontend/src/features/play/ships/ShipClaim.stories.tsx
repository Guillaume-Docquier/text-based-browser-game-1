import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { Button } from "@/components/button.tsx"
import { ClaimPanel } from "./ShipClaim.tsx"

const meta = {
  title: "Application/Planet Claim",
  component: ClaimPanel,
  args: {
    ship: "Colony ship C-1-3-1",
    planet: "Atlas · 42:73:15",
    building: "Command center",
    site: 0,
    owner: "Alice",
    cost: 0,
    status: "Draft",
    disabled: false,
    confirm: (): void => {},
    dismiss: (): void => {},
  },
} satisfies Meta<typeof ClaimPanel>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = { render: () => <Planning /> }
export const Submitted: Story = { args: { status: "Planned" } }
function Planning(): ReactElement {
  const [status, setStatus] = useState<"Draft" | "Planned" | undefined>("Draft")
  return status === undefined ? (
    <Button
      onClick={() => {
        setStatus("Draft")
      }}
    >
      Preview claim
    </Button>
  ) : (
    <ClaimPanel
      {...meta.args}
      status={status}
      confirm={() => {
        setStatus("Planned")
      }}
      dismiss={() => {
        setStatus(undefined)
      }}
    />
  )
}

import type { Meta, StoryObj } from "@storybook/react-vite"
import type { ReactElement } from "react"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "./select.tsx"

const SHIPS = [
  { value: "expeditionary", label: "Expeditionary Ship" },
  { value: "home-guard", label: "Home Guard" },
  { value: "reserve", label: "Reserve Ship" },
]

const meta = {
  title: "Design System/Select",
  component: Select,
  args: { items: SHIPS },
  render: (args): ReactElement => (
    <Select {...args}>
      <SelectTrigger aria-label="Ship" className="w-64">
        <SelectValue placeholder="Choose a ship" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Available ships</SelectLabel>
          <SelectItem value="expeditionary">Expeditionary Ship</SelectItem>
          <SelectItem value="home-guard">Home Guard</SelectItem>
          <SelectSeparator />
          <SelectItem value="reserve">Reserve Ship</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  ),
} satisfies Meta<typeof Select>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {}

export const InitialSelection: Story = {
  args: { defaultValue: "home-guard" },
}

export const Disabled: Story = {
  args: { disabled: true },
}

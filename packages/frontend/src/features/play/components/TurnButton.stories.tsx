import { noop } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ComponentProps, type ReactElement, useEffect, useState } from "react"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { TurnButton, TurnTimer } from "./TurnButton.tsx"

type TurnControlsProps = ComponentProps<typeof TurnButton> & ComponentProps<typeof TurnTimer>
type TurnButtonStoryArgs = Omit<TurnControlsProps, "countdown"> & {
  countdownSeconds: number
}

type TurnButtonMeta = Omit<Meta<TurnButtonStoryArgs>, "component"> & {
  component: typeof TurnButton
}

function TurnControls(props: TurnControlsProps): ReactElement {
  return (
    <div className="flex items-center gap-6 max-[820px]:flex-col max-[820px]:gap-1">
      <TurnTimer {...props} />
      <TurnButton {...props} />
    </div>
  )
}

const meta = {
  title: "Application/Turn Button",
  component: TurnButton,
  args: {
    turn: 12,
    status: TurnStatus.COLLECTING_ACTIONS,
    ready: 3,
    participants: 6,
    countdownSeconds: 8263,
    deadline: "Next turn at 8:00 PM",
    isLockedIn: false,
    isPending: false,
    disabled: false,
    onToggle: noop,
  },
  render: ({ countdownSeconds, ...args }): ReactElement => (
    <TurnControls {...args} countdown={Temporal.Duration.from({ seconds: countdownSeconds })} />
  ),
} satisfies TurnButtonMeta

export default meta
type Story = StoryObj<Omit<typeof meta, "component">>

export const Interactive: Story = {
  render: function Render(args) {
    const [isLockedIn, setIsLockedIn] = useState(args.isLockedIn)
    const [countdown, setCountdown] = useState(() => Temporal.Duration.from({ seconds: args.countdownSeconds }))

    // CONSTRAINT: Reset the countdown when the storybook prop changes
    useEffect(() => {
      setCountdown(Temporal.Duration.from({ seconds: args.countdownSeconds }))
    }, [args.countdownSeconds])

    useEffect(() => {
      const interval = setInterval(() => {
        setCountdown((currentCountdown) => currentCountdown.subtract({ seconds: 1 }))
      }, 1000)

      return (): void => {
        clearInterval(interval)
      }
    }, [])

    return (
      <TurnControls
        key={args.countdownSeconds}
        {...args}
        isLockedIn={isLockedIn}
        ready={args.ready + Number(isLockedIn) - Number(args.isLockedIn)}
        onToggle={() => {
          setIsLockedIn(!isLockedIn)
        }}
        countdown={countdown}
      />
    )
  },
}

export const Normal: Story = {}

export const LockedIn: Story = {
  args: { isLockedIn: true, ready: 4 },
}

export const Pending: Story = {
  args: { isPending: true },
}

export const AwaitingProcessing: Story = {
  args: { disabled: true, isLockedIn: true, status: TurnStatus.AWAITING_PROCESSING },
}

export const Resolving: Story = {
  args: { disabled: true, isLockedIn: true, status: TurnStatus.PROCESSING },
}

export const Completed: Story = {
  args: { disabled: true, isLockedIn: true, status: TurnStatus.COMPLETED },
}

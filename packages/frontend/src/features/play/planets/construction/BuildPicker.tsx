import { cn } from "cn"
import type { ReactElement, ReactNode } from "react"
import type { Credits } from "shared/domain/players/Credits.ts"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/select.tsx"

export function BuildPicker<T extends string>({
  label,
  placeholder,
  selected,
  disabled,
  choices,
  renderIcon,
  onSelect,
  children,
}: {
  label: string
  placeholder: string
  selected: T | undefined
  disabled: boolean
  choices: Array<{ value: T; label: string; cost: Credits }>
  renderIcon: (type: T) => ReactNode
  onSelect: (type: T) => void
  children?: ReactNode
}): ReactElement {
  const name = choices.find((choice) => choice.value === selected)?.label
  return (
    <Select<T>
      items={choices}
      value={selected ?? null}
      disabled={disabled}
      onValueChange={(value) => {
        if (value !== null) {
          onSelect(value)
        }
      }}
    >
      <SelectTrigger
        aria-label={label}
        aria-description={name ?? placeholder}
        className={cn(
          "w-full border-border bg-muted text-foreground data-placeholder:text-foreground focus-visible:border-sky-300/75 focus-visible:ring-sky-300/15 aria-expanded:border-sky-300/75 aria-expanded:ring-2 aria-expanded:ring-sky-300/15 aria-expanded:[&>svg]:rotate-180",
          children === undefined ? "px-4" : "rounded-lg py-[3px] pr-2.5 pl-0 data-[size=default]:h-auto",
        )}
      >
        {children ?? placeholder}
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="w-(--anchor-width) rounded-lg border border-input bg-card p-1">
        {choices.map(({ value, label, cost: price }) => (
          <SelectItem
            key={value}
            value={value}
            label={label}
            aria-label={label}
            aria-description={`${price} credits`}
            className="group h-11 cursor-pointer rounded-md py-1 pl-2 pr-2.5 [&>div]:min-w-0 [&>div]:flex-1 [&>span]:hidden data-selected:text-sky-300 data-highlighted:bg-sky-300/15! data-highlighted:ring-1 data-highlighted:ring-sky-300/30 data-highlighted:ring-inset"
          >
            <span className="flex w-full items-center gap-3 text-[15px] [&>svg]:size-[30px]! [&_svg_svg]:size-[18px]!">
              {renderIcon(value)}
              {label}
              <span className="ml-auto text-sm font-semibold tabular-nums group-data-highlighted:text-sky-300!">${price}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

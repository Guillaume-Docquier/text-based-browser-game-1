import { Popover } from "@base-ui/react/popover"
import { ChevronDown } from "lucide-react"
import { Fragment, type ReactElement, useId } from "react"
import { Separator } from "@/components/separator.tsx"

type Option<T> = Readonly<{ value: T; label: string; color?: string }>

function summary<T>(options: ReadonlyArray<Option<T>>, selected: readonly T[]): string {
  if (selected.length === options.length) {
    return "All"
  }
  if (selected.length === 0) {
    return "None"
  }
  if (selected.length === 1) {
    return options.find(({ value }) => value === selected[0])?.label ?? "None"
  }
  return `${selected.length} selected`
}

export function PlanetFilter<T extends string>({
  label,
  options,
  selected,
  onChange,
  separatorBefore,
}: {
  label: string
  options: ReadonlyArray<Option<T>>
  selected: readonly T[]
  onChange: (values: T[]) => void
  separatorBefore?: T
}): ReactElement {
  const description = useId()
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="font-medium text-muted-foreground">{label}</span>
      <Popover.Root>
        <Popover.Trigger
          aria-label={label}
          aria-describedby={description}
          className="flex h-9 w-44 items-center justify-between gap-2 rounded-lg border border-input bg-input/30 px-3 outline-none hover:bg-input/50 focus-visible:ring-2 focus-visible:ring-ring data-popup-open:border-ring data-popup-open:ring-2 data-popup-open:ring-ring/20 data-popup-open:[&>svg]:rotate-180"
        >
          <span id={description} className="truncate">
            {summary(options, selected)}
          </span>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner align="end" sideOffset={5} className="z-50">
            <Popover.Popup
              aria-label={label}
              className="max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto rounded-lg border bg-popover p-1.5 text-sm text-popover-foreground shadow-lg"
            >
              {options.map(({ value, label: name, color }) => (
                <Fragment key={value}>
                  {value === separatorBefore && <Separator className="my-1" />}
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 hover:bg-accent">
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-foreground"
                      checked={selected.includes(value)}
                      onChange={(event) => {
                        onChange(event.target.checked ? [...selected, value] : selected.filter((option) => option !== value))
                      }}
                    />
                    {color !== undefined && <PlayerMarker color={color} />}
                    {name}
                  </label>
                </Fragment>
              ))}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}

export function PlayerMarker({ color }: { color: string }): ReactElement {
  return <span aria-hidden className="size-3 shrink-0 rounded-full border border-foreground/20" style={{ backgroundColor: color }} />
}

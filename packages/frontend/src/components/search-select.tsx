import { Combobox } from "@base-ui/react/combobox"
import { cn } from "cn"
import { CheckIcon, ChevronDownIcon } from "lucide-react"
import { type JSX, type Ref, useRef, useState } from "react"

const MAX_VISIBLE_OPTIONS = 50

type SearchSelectOption = { id: string; label: string }

export function SearchSelect<TOption extends SearchSelectOption>({
  label,
  options,
  value,
  placeholder,
  disabled = false,
  onValueChange,
  onSearchChange,
  maxHeight = "18rem",
  minimumOptions = 2,
}: {
  label: string
  options: readonly TOption[]
  value: TOption["id"] | undefined
  placeholder: string
  disabled?: boolean
  maxHeight?: string
  minimumOptions?: 1 | 2
  onSearchChange?: (query: string) => void
  onValueChange: (value: TOption["id"]) => void
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const anchorRef = useRef<HTMLDivElement>(null)
  const isDisabled = disabled || options.length < minimumOptions
  const isOpen = open && !isDisabled
  const selectedOption = options.find((option) => option.id === value)
  const matchingOptions = filterOptions(options, search)
  const visibleOptions = matchingOptions.slice(0, MAX_VISIBLE_OPTIONS)

  return (
    <Combobox.Root
      items={options}
      filteredItems={visibleOptions}
      value={selectedOption ?? null}
      itemToStringLabel={(option) => option.label}
      itemToStringValue={(option) => option.id}
      isItemEqualToValue={(option, selected) => option.id === selected.id}
      onValueChange={(option) => {
        if (option !== null) {
          onValueChange(option.id)
        }
      }}
      disabled={isDisabled}
      autoHighlight
      loopFocus={false}
      open={isOpen}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) {
          setSearch("")
        }
      }}
      inputValue={isOpen ? search : (selectedOption?.label ?? "")}
      onInputValueChange={(nextSearch, details) => {
        if (details.reason === "input-change") {
          setSearch(nextSearch)
          onSearchChange?.(nextSearch)
        }
      }}
    >
      <SearchField
        anchorRef={anchorRef}
        disabled={isDisabled}
        label={label}
        placeholder={placeholder}
        selection={isOpen ? undefined : selectedOption}
        onOpen={() => {
          setOpen(true)
        }}
      />
      <Combobox.Portal>
        <Combobox.Positioner anchor={anchorRef} align="start" sideOffset={4} className="z-50">
          <Combobox.Popup
            style={{ maxHeight: `min(${maxHeight},var(--available-height))` }}
            className="dark w-(--anchor-width) min-w-[min(15rem,var(--available-width))] overflow-y-auto rounded-3xl bg-popover/90 p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/5 backdrop-blur-2xl backdrop-saturate-150"
          >
            {visibleOptions.length > 0 ? (
              <Combobox.List aria-label={label}>
                {(option: TOption) => (
                  <Combobox.Item
                    key={option.id}
                    value={option}
                    className="flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-sm font-medium outline-none data-highlighted:bg-foreground/10"
                  >
                    <span className="wrap-anywhere">{option.label}</span>
                    <Combobox.ItemIndicator>
                      <CheckIcon className="size-4 shrink-0" aria-hidden="true" />
                    </Combobox.ItemIndicator>
                  </Combobox.Item>
                )}
              </Combobox.List>
            ) : (
              <div role="status" className="px-3 py-2 text-sm text-muted-foreground">
                No matching options
              </div>
            )}
            {matchingOptions.length > MAX_VISIBLE_OPTIONS ? (
              <div className="px-3 py-2 text-xs text-muted-foreground">
                Showing first {MAX_VISIBLE_OPTIONS} of {matchingOptions.length}. Keep typing to narrow the list.
              </div>
            ) : null}
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

function SearchField({
  anchorRef,
  disabled,
  label,
  placeholder,
  selection,
  onOpen,
}: {
  anchorRef: Ref<HTMLDivElement>
  disabled: boolean
  label: string
  placeholder: string
  selection: SearchSelectOption | undefined
  onOpen: () => void
}): JSX.Element {
  return (
    <Combobox.InputGroup
      ref={anchorRef}
      className={cn(
        "@container grid min-h-9 w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5 rounded-3xl border border-transparent bg-input/50 px-3 text-sm transition-[color,box-shadow,background-color] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <Combobox.Input
        aria-label={label}
        placeholder={placeholder}
        className={cn(
          "col-start-1 row-start-1 h-full w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed",
          selection !== undefined && "text-transparent",
        )}
        onFocus={onOpen}
      />
      {selection !== undefined && (
        <span aria-hidden className="pointer-events-none col-start-1 row-start-1 py-1 wrap-anywhere @max-[8rem]:text-xs">
          {selection.label}
        </span>
      )}
      <ChevronDownIcon className="pointer-events-none size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Combobox.InputGroup>
  )
}

function filterOptions<T extends SearchSelectOption>(options: readonly T[], search: string): readonly T[] {
  const normalized = search.trim().toLowerCase()
  return normalized === "" ? options : options.filter((option) => option.label.toLowerCase().includes(normalized))
}

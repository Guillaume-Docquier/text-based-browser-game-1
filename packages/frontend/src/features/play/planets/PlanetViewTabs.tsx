import { Tabs } from "@base-ui/react/tabs"
import { ArrowRightLeft, Hexagon, Rocket } from "lucide-react"
import type { ReactElement } from "react"
import { MapControls } from "../components/MapControls.tsx"

type PlanetViewTabsProps = {
  onBack: () => void
  counts: { ships: number; transfers: number } | undefined
}

export function PlanetViewTabs({ onBack, counts }: PlanetViewTabsProps): ReactElement {
  const views = [
    { value: "surface", label: "Surface", Icon: Hexagon },
    { value: "ships", label: "Ships", Icon: Rocket, count: counts?.ships },
    { value: "logistics", label: "Logistics", Icon: ArrowRightLeft, count: counts?.transfers },
  ]

  return (
    <div className="relative flex shrink-0 justify-center pt-2.5 max-md:pt-15 max-[360px]:pl-[var(--dock,0px)]">
      <MapControls back={{ label: "System", onClick: onBack }} />
      <Tabs.List
        aria-label="Planet views"
        activateOnFocus
        className="flex items-center rounded-xl border border-white/15 bg-card p-1 shadow-lg"
      >
        {views.map(({ value, label, Icon, count }) => (
          <Tabs.Tab
            key={value}
            value={value}
            className="flex h-8.5 cursor-pointer items-center justify-center gap-2 rounded-md px-4 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring data-active:bg-amber-500/20 data-active:text-amber-400 data-active:inset-ring data-active:inset-ring-amber-500/50 max-sm:gap-1 max-sm:px-2"
          >
            <Icon aria-hidden className="size-4 max-[400px]:hidden" />
            {label}
            {count !== undefined && (
              <span aria-hidden className="min-w-5 rounded-sm bg-white/10 px-1 text-xs leading-5 font-semibold tabular-nums">
                {count}
              </span>
            )}
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </div>
  )
}

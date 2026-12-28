import { Link } from "@tanstack/react-router"
import { Earth, Orbit, type LucideIcon, Rocket, Users } from "lucide-react"
import type { ReactElement } from "react"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { FileRouteTypes } from "@/routeTree.gen.ts"

type GameSideNavLink = {
  to: Extract<FileRouteTypes["to"], `/games/$gameId/play${string}`>
  Icon: LucideIcon
  label: string
}

const gameSideNavLinks: readonly GameSideNavLink[] = [
  { to: "/games/$gameId/play/galaxy", Icon: Orbit, label: "Galaxy" },
  { to: "/games/$gameId/play/planets", Icon: Earth, label: "Planets" },
  { to: "/games/$gameId/play/ships", Icon: Rocket, label: "Ships" },
  { to: "/games/$gameId/play/players", Icon: Users, label: "Players" },
]

export function GameSideNav({ gameId }: { gameId: GameId }): ReactElement {
  return (
    <nav
      className="absolute top-1/2 left-0 z-30 w-(--dock) -translate-y-1/2 rounded-r-lg bg-sidebar text-sidebar-foreground/70"
      aria-label="Game navigation"
    >
      {gameSideNavLinks.map(({ to, Icon, label }) => (
        <Link
          key={to}
          to={to}
          params={{ gameId }}
          aria-label={label}
          className="group flex size-(--dock) items-center overflow-hidden rounded-r-lg font-normal transition-[width,background-color] hover:w-[133px] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:w-[133px] focus-visible:bg-sidebar-accent focus-visible:text-sidebar-accent-foreground focus-visible:outline-sidebar-ring focus-visible:outline-2 focus-visible:-outline-offset-2 motion-reduce:transition-none"
          inactiveProps={{ className: "bg-inherit" }}
          activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_2px_0_var(--sidebar-primary)]" }}
        >
          <span className="grid size-(--dock) shrink-0 place-items-center">
            <Icon className="size-5" aria-hidden />
          </span>
          <span className="invisible group-hover:visible group-focus-visible:visible">{label}</span>
        </Link>
      ))}
    </nav>
  )
}

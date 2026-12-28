import type { ReactElement, ReactNode } from "react"
import type { GameId } from "shared/domain/games/GameId.ts"
import { Skeleton } from "@/components/skeleton.tsx"
import { GameSideNav } from "@/features/play/components/GameSideNav.tsx"
import { GameTopBar } from "@/features/play/components/GameTopBar.tsx"
import { useUpdateReadinessAction } from "../actions/useUpdateReadinessAction.ts"

type GameLayoutProps = { gameId: GameId; children: ReactNode }

export function GameLayout(props: GameLayoutProps): ReactElement {
  const updateReadiness = useUpdateReadinessAction()
  return <GameLayoutView {...props} updateReadiness={updateReadiness} />
}

export function GameLayoutView({
  gameId,
  children,
  updateReadiness,
}: GameLayoutProps & { updateReadiness: ReturnType<typeof useUpdateReadinessAction> }): ReactElement {
  return (
    <div className="relative isolate h-dvh w-full overflow-hidden bg-background/65 [--dock:48px] [--hud:76px] [--panel:min(502px,calc(50%_-_138px))] max-[1100px]:[--hud:136px] max-[1100px]:[--panel:50%] max-[820px]:[--hud:174px] max-sm:[--dock:40px]">
      <GameSideNav gameId={gameId} />
      <GameTopBar updateReadiness={updateReadiness} />
      <main className="flex size-full">{children}</main>
    </div>
  )
}

export function GameLayoutSkeleton(): ReactElement {
  return (
    <div className="flex h-dvh justify-between">
      <Skeleton className="h-19 w-2/5" />
      <Skeleton className="h-19 w-2/5" />
    </div>
  )
}

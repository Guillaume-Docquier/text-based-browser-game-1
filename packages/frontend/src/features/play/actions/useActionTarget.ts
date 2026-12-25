import type { GameId } from "shared/domain/games/GameId.ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"

export function useActionTarget(): { gameId: GameId; turn: TurnNumber } {
  const { worldView } = usePlayGameContext()
  return {
    gameId: worldView.gameId,
    turn: worldView.turn,
  }
}

import type { GameId } from "shared/domain/games/GameId.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"

export function useActionTarget(): { gameId: GameId; turn: number } | null {
  const { playerView } = usePlayGameContext()
  if (playerView.turn === null || playerView.ending !== null) {
    return null
  }
  return {
    gameId: playerView.gameId,
    turn: playerView.turn,
  }
}

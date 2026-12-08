export const LAST_PLAYABLE_TURN = 100

export type MatchOutcome = "SUCCESS" | "LOSS"

export function endingAfterTurn(turn: number, progress: number, target: number): MatchOutcome | null {
  if (progress >= target) {
    return "SUCCESS"
  }
  return turn >= LAST_PLAYABLE_TURN ? "LOSS" : null
}

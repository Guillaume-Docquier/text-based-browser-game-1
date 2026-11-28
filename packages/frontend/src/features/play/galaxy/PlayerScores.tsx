import type { GameDetails, PlayerView } from "@api-types"
import type { ReactElement } from "react"
import { ZERO_POINTS } from "shared/domain/world/transportPoints.ts"
import { formatPointShares } from "../formatPointShares.ts"

export function PlayerScores({ players, scores }: { players: GameDetails["players"]; scores: PlayerView["scores"] }): ReactElement {
  const transportLabels = formatPointShares(new Map(players.map(({ id }) => [id, scores[id]?.transport ?? ZERO_POINTS])))
  return (
    <section className="rounded-xl border border-border/70 bg-card px-5 py-4">
      <table className="w-full text-left text-sm">
        <caption className="mb-2 text-left font-heading text-lg font-semibold">Contribution points</caption>
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col">Player</th>
            <th scope="col" className="text-right">
              Production
            </th>
            <th scope="col" className="text-right pl-3">
              Transport
            </th>
            <th scope="col" className="text-right pl-3">
              Refining
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/65">
          {players.map((player) => (
            <tr key={player.id}>
              <th scope="row" className="break-words py-1 font-medium">
                {player.alias}
              </th>
              <td className="text-right tabular-nums">{scores[player.id]?.production}</td>
              <td className="break-all pl-3 text-right tabular-nums">{transportLabels.get(player.id)}</td>
              <td className="pl-3 text-right tabular-nums">{scores[player.id]?.refining}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

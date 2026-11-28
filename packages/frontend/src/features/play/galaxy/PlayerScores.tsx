import type { GameDetails, PlayerView } from "@api-types"
import type { ReactElement } from "react"

export function PlayerScores({ players, scores }: { players: GameDetails["players"]; scores: PlayerView["scores"] }): ReactElement {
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
          </tr>
        </thead>
        <tbody className="divide-y divide-border/65">
          {players.map((player) => (
            <tr key={player.id}>
              <th scope="row" className="break-words py-1 font-medium">
                {player.alias}
              </th>
              <td className="text-right tabular-nums">{scores[player.id]?.production}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

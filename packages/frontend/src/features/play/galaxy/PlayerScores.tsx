import type { GameDetails, PlayerView } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import type { ReactElement } from "react"
import { ZERO_POINTS } from "shared/domain/world/transportPoints.ts"
import { formatPointShares } from "../formatPointShares.ts"

const ordinal = new Intl.PluralRules("en", { type: "ordinal" })

function rankLabel(rank: number): string {
  const suffix = ordinal.select(rank)
  return rank + (suffix === "one" ? "st" : suffix === "two" ? "nd" : suffix === "few" ? "rd" : "th")
}

export function PlayerScores({
  players,
  scores,
  standings = null,
  currentPlayerId,
}: {
  players: GameDetails["players"]
  scores: PlayerView["scores"]
  standings?: PlayerView["standings"]
  currentPlayerId?: string
}): ReactElement {
  const transportLabels = formatPointShares(new Map(players.map(({ id }) => [id, scores[id]?.transport ?? ZERO_POINTS])))
  const totalLabels = formatPointShares(new Map((standings ?? []).map((s) => [s.playerId, s.total])))
  const roster = new Map(players.map((p) => [p.id, p]))
  const rows = standings ?? players.map((p) => ({ playerId: p.id, rank: null }))
  return (
    <section className="min-w-0 overflow-x-auto rounded-xl border border-border/70 bg-card px-5 py-4">
      <table className="w-full text-left text-sm">
        <caption className="mb-2 text-left font-heading text-lg font-semibold">
          {standings === null ? "Contribution points" : "Final standings"}
        </caption>
        <thead className="text-muted-foreground">
          <tr>
            {standings !== null && (
              <th scope="col" className="pr-3">
                Rank
              </th>
            )}
            <th scope="col">Player</th>
            <th scope="col" className="pl-3 text-right">
              Production
            </th>
            <th scope="col" className="pl-3 text-right">
              Transport
            </th>
            <th scope="col" className="pl-3 text-right">
              Refining
            </th>
            {standings !== null && (
              <th scope="col" className="pl-3 text-right">
                Total
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/65">
          {rows.map(({ playerId, rank }) => {
            const player = roster.get(playerId)
            Assert.isDefined(player)
            return (
              <ScoreRow
                key={playerId}
                rank={rank}
                alias={player.alias}
                current={playerId === currentPlayerId}
                score={scores[playerId]}
                transport={transportLabels.get(playerId)}
                total={totalLabels.get(playerId)}
              />
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

function ScoreRow({
  rank,
  alias,
  current,
  score,
  transport,
  total,
}: {
  rank: number | null
  alias: string
  current: boolean
  score: PlayerView["scores"][keyof PlayerView["scores"]] | undefined
  transport: string | undefined
  total: string | undefined
}): ReactElement {
  return (
    <tr>
      {rank !== null && <td className="pr-3 align-top tabular-nums">{rankLabel(rank)}</td>}
      <th scope="row" className="py-1 font-medium">
        {alias}
        {current && <span className="ml-1 text-xs text-muted-foreground"> (you)</span>}
        {rank === 1 && <span className="ml-2 text-xs font-semibold text-amber-300"> Winner</span>}
      </th>
      <td className="pl-3 text-right tabular-nums">{score?.production}</td>
      <td className="break-all pl-3 text-right tabular-nums">{transport}</td>
      <td className="pl-3 text-right tabular-nums">{score?.refining}</td>
      {rank !== null && <td className="break-all pl-3 text-right font-semibold tabular-nums">{total}</td>}
    </tr>
  )
}

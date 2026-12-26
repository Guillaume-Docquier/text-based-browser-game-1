import type { ReactElement } from "react"

export function MetalExtractionPassiveItem({ metalDensity }: { metalDensity: number }): ReactElement {
  return (
    <dl className="flex justify-between gap-3">
      <dt>Extraction per turn</dt>
      <dd className="text-right font-semibold tabular-nums">{metalDensity}</dd>
    </dl>
  )
}

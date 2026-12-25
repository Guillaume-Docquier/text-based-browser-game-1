import type { StarView } from "@api-types"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { StarPreset } from "shared/domain/world/stars/StarPreset.ts"

type StarStyle = {
  readonly radius: number
  readonly color: string
  readonly haloRadius: number
  readonly halo: string
  readonly opacity: number
}

const STAR_STYLE: StarStyle = { radius: 0.5, color: "#ffe865", haloRadius: 4, halo: "url(#galaxy-star-glow)", opacity: 1 }
const SOL_STYLE: StarStyle = { radius: STAR_STYLE.radius * 3, color: "#fb923c", haloRadius: 8, halo: "url(#galaxy-sol-glow)", opacity: 1 }
const UNKNOWN_STYLE: StarStyle = { radius: STAR_STYLE.radius, color: "#5d5d5d", haloRadius: 0, halo: "none", opacity: 1 }

export function starStyle(star: StarView): StarStyle {
  if (star.state === ObservationState.UNKNOWN) {
    return UNKNOWN_STYLE
  }
  const style = star.preset === StarPreset.SOL ? SOL_STYLE : STAR_STYLE
  return star.state === ObservationState.EXPLORED ? { ...style, haloRadius: style.haloRadius * 0.64, opacity: 0.57 } : style
}

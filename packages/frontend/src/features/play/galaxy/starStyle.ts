import { StarPreset } from "shared/domain/world/stars/StarPreset.ts"

type StarStyle = {
  readonly radius: number
  readonly color: string
  readonly haloRadius: number
  readonly halo: string
}

const STAR_STYLE: StarStyle = { radius: 0.5, color: "#fde047", haloRadius: 1.5, halo: "url(#galaxy-star-glow)" }
const SOL_STYLE: StarStyle = { radius: STAR_STYLE.radius * 3, color: "#fb923c", haloRadius: 6, halo: "url(#galaxy-sol-glow)" }

export function starStyle({ preset }: { preset: StarPreset }): StarStyle {
  return preset === StarPreset.SOL ? SOL_STYLE : STAR_STYLE
}

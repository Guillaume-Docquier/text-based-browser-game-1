import { StarPreset } from "shared/domain/world/stars/StarPreset.ts"
import sol from "@/assets/planets/sol-small.png"
import defaultStar from "@/assets/planets/star-small.png"

export function starImage({ preset }: { preset: StarPreset }): string {
  return preset === StarPreset.SOL ? sol : defaultStar
}

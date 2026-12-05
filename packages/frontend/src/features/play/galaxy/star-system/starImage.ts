import { BodyPreset } from "shared/domain/world/BodyPreset.ts"
import sol from "@/assets/planets/sol-small.png"
import defaultStar from "@/assets/planets/star-small.png"

export function starImage({ preset }: { preset: BodyPreset }): string {
  return preset === BodyPreset.SOL ? sol : defaultStar
}

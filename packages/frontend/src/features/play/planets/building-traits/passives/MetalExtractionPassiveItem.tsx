import { Pickaxe } from "lucide-react"
import type { ReactElement } from "react"
import { TraitRow } from "../TraitRow.tsx"

export function MetalExtractionPassiveItem({ metalDensity }: { metalDensity: number }): ReactElement {
  return <TraitRow icon={Pickaxe} label="Metal extraction" value={`${metalDensity} per turn`} />
}
